#!/usr/bin/env node
// shot.mjs: check one page's worked example ("demo") in a real, private headless Chrome.
//
//   node automation/qa/shot.mjs <url> [options]      (guide: automation/qa/SHOT.md)
//
// No dependencies: it drives Chrome over the DevTools protocol with Node's own
// WebSocket. Each run starts its own Chrome with a fresh temporary profile and a
// port chosen by Chrome, so many runs can go at once and the user's own Chrome is
// never touched. Chrome and the profile are removed on exit, error or timeout.
//
// Exit codes: 0 clean run, 1 the page has problems, 2 the tool itself failed.

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const CONTROLS = 'button, a[href], input, select, textarea, [role=button], [role=radio], [role=tab], [tabindex]';
const MAX_SHOT_HEIGHT = 6000;
const MAX_FULL_HEIGHT = 15000;
const REVEAL_CAP_MS = 5000;
const SETTLE_MS = 250;
// Analytics and ad hosts are blocked so test runs never count as visits or conversions.
const BLOCK = ['googletagmanager.com', 'google-analytics.com', 'googleadservices.com', 'doubleclick.net', 'google.com/pagead', 'google.com/ccm', 'clarity.ms', 'connect.facebook.net', 'facebook.com/tr'];
const isBlocked = (url) => BLOCK.some((b) => url.includes(b));

const USAGE = `usage: node automation/qa/shot.mjs <url> [options]
  --out <dir>          screenshots and report (default _preview/_shots/<slug-or-host>)
  --width <px>         viewport width, default 1280 (360 for phone)
  --height <px>        viewport height, default 900
  --theme light|dark   default dark (the site's own default)
  --reduced-motion     emulate prefers-reduced-motion: reduce
  --no-js              disable JavaScript
  --selector <css>     element to screenshot and measure, default "#demo"
  --steps <json>       JSON array of steps, or @file.json
  --full               also capture the full page
  --timeout <ms>       overall timeout, default 45000
See automation/qa/SHOT.md.`;

// ── arguments ───────────────────────────────────────────────────────────

function parseArgs(argv) {
  const o = { width: 1280, height: 900, theme: 'dark', reducedMotion: false, js: true, selector: '#demo', steps: null, full: false, timeout: 45000, out: null, url: null };
  const need = (i, name) => { if (i >= argv.length) usage(`${name} needs a value`); return argv[i]; };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--out') o.out = need(++i, a);
    else if (a === '--width') o.width = int(need(++i, a), a);
    else if (a === '--height') o.height = int(need(++i, a), a);
    else if (a === '--theme') { o.theme = need(++i, a); if (!['light', 'dark'].includes(o.theme)) usage('--theme must be light or dark'); }
    else if (a === '--reduced-motion') o.reducedMotion = true;
    else if (a === '--no-js') o.js = false;
    else if (a === '--selector') o.selector = need(++i, a);
    else if (a === '--steps') o.steps = parseSteps(need(++i, a));
    else if (a === '--full') o.full = true;
    else if (a === '--timeout') o.timeout = int(need(++i, a), a);
    else if (a === '-h' || a === '--help') { console.log(USAGE); process.exit(0); }
    else if (a.startsWith('--')) usage(`unknown option ${a}`);
    else if (!o.url) o.url = a;
    else usage(`unexpected argument ${a}`);
  }
  if (!o.url) usage('no url given');
  try { new URL(o.url); } catch { usage(`not a url: ${o.url}`); }
  return o;
}

function int(v, name) {
  const n = Number(v);
  if (!Number.isInteger(n) || n <= 0) usage(`${name} must be a positive whole number`);
  return n;
}

const ACTIONS = ['shot', 'click', 'key', 'type', 'set', 'focus', 'wait', 'scroll', 'eval', 'expect'];
function parseSteps(text) {
  let steps;
  try {
    if (text.startsWith('@')) text = fs.readFileSync(text.slice(1), 'utf8');
    steps = JSON.parse(text);
  } catch (e) { usage(`--steps is not valid JSON: ${e.message}`); }
  if (!Array.isArray(steps)) usage('--steps must be a JSON array');
  steps.forEach((s, i) => {
    const acts = Object.keys(s || {}).filter((k) => ACTIONS.includes(k));
    const extra = Object.keys(s || {}).filter((k) => !ACTIONS.includes(k) && !['times', 'value'].includes(k));
    if (acts.length !== 1 || extra.length) usage(`step ${i + 1} must have exactly one of ${ACTIONS.join(', ')} (got ${JSON.stringify(s)})`);
    if (acts[0] === 'set' && !('value' in s)) usage(`step ${i + 1}: "set" needs a "value"`);
  });
  return steps;
}

function usage(msg) {
  console.error(`shot: ${msg}\n\n${USAGE}`);
  process.exit(2);
}

// ── Chrome process and cleanup ──────────────────────────────────────────

const proc = { chrome: null, profile: null, cdp: null, cleaned: false, stderr: '' };

function killGroup() {
  const c = proc.chrome;
  if (!c) return;
  try { process.kill(-c.pid, 'SIGKILL'); } catch { /* group already gone */ }
  try { c.kill('SIGKILL'); } catch { /* already gone */ }
}

function removeProfile() {
  if (!proc.profile) return;
  try { fs.rmSync(proc.profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); } catch { /* reported by the caller's check */ }
}

const exited = (c) => c.exitCode !== null || c.signalCode !== null;
const waitExit = (c, ms) => (exited(c) ? Promise.resolve() : Promise.race([new Promise((r) => c.once('exit', r)), sleep(ms)]));

async function cleanup() {
  if (proc.cleaned) return;
  proc.cleaned = true;
  if (proc.cdp) {
    await Promise.race([proc.cdp.send('Browser.close').catch(() => {}), sleep(1500)]);
    proc.cdp.close();
  }
  if (proc.chrome) {
    await waitExit(proc.chrome, 2000);
    killGroup(); // also sweeps helper processes left in the group
    await waitExit(proc.chrome, 2000);
    proc.chrome.stderr?.destroy();
  }
  removeProfile();
}

// Last resort if Node exits some other way: synchronous kill and delete.
process.on('exit', () => { if (!proc.cleaned) { killGroup(); removeProfile(); } });
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(sig, async () => { console.log(`PROBLEM tool: interrupted (${sig})`); await cleanup(); process.exit(2); });
}

async function launchChrome(o) {
  if (!fs.existsSync(CHROME)) throw new ToolError(`Google Chrome not found at ${CHROME}. Install it or set CHROME_PATH.`);
  proc.profile = fs.mkdtempSync(path.join(os.tmpdir(), 'nunik-shot-'));
  const args = [
    '--headless', '--remote-debugging-port=0', `--user-data-dir=${proc.profile}`,
    '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-sync',
    '--disable-background-networking', '--disable-component-update', '--disable-default-apps',
    '--password-store=basic', '--use-mock-keychain', '--hide-scrollbars', '--mute-audio',
    '--disable-features=Translate,MediaRouter,OptimizationHints', `--window-size=${o.width},${o.height}`, 'about:blank',
  ];
  // detached: Chrome gets its own process group, so cleanup can kill it and every helper at once.
  proc.chrome = spawn(CHROME, args, { detached: true, stdio: ['ignore', 'ignore', 'pipe'] });
  proc.chrome.stderr.on('data', (d) => { proc.stderr = (proc.stderr + d).slice(-3000); });
  let spawnError = null;
  proc.chrome.on('error', (e) => { spawnError = e; });
  const portFile = path.join(proc.profile, 'DevToolsActivePort');
  const until = Date.now() + 20000;
  while (Date.now() < until) {
    if (spawnError) throw new ToolError(`could not start Chrome: ${spawnError.message}`);
    if (exited(proc.chrome)) throw new ToolError(`Chrome exited at start (code ${proc.chrome.exitCode}). ${proc.stderr.trim().split('\n').slice(-3).join(' ')}`);
    if (fs.existsSync(portFile)) {
      const [port, wsPath] = fs.readFileSync(portFile, 'utf8').trim().split('\n');
      if (port && wsPath) return `ws://127.0.0.1:${port}${wsPath}`;
    }
    await sleep(50);
  }
  throw new ToolError('Chrome did not open its DevTools port within 20 seconds');
}

class ToolError extends Error {}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ── a minimal DevTools protocol client ──────────────────────────────────

class CDP {
  static async connect(url) {
    const ws = new WebSocket(url);
    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve, { once: true });
      ws.addEventListener('error', () => reject(new ToolError('could not connect to Chrome DevTools')), { once: true });
    });
    return new CDP(ws);
  }
  constructor(ws) {
    this.ws = ws;
    this.seq = 0;
    this.pending = new Map();
    this.listeners = [];
    ws.addEventListener('message', (e) => {
      const m = JSON.parse(e.data);
      if (m.id && this.pending.has(m.id)) {
        const p = this.pending.get(m.id);
        this.pending.delete(m.id);
        if (m.error) p.reject(new Error(`${p.method}: ${m.error.message}`));
        else p.resolve(m.result);
      } else if (m.method) {
        for (const fn of this.listeners) fn(m.method, m.params, m.sessionId);
      }
    });
    ws.addEventListener('close', () => {
      for (const p of this.pending.values()) p.reject(new ToolError('Chrome closed the DevTools connection'));
      this.pending.clear();
    });
  }
  send(method, params = {}, sessionId) {
    const id = ++this.seq;
    this.ws.send(JSON.stringify({ id, method, params, sessionId }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject, method }));
  }
  on(fn) { this.listeners.push(fn); }
  close() { try { this.ws.close(); } catch { /* already closed */ } }
}

// ── code that runs inside the page ──────────────────────────────────────
// One self-contained function; each evaluation calls it fresh, so nothing is
// left on the page's window. It works with page JavaScript disabled too.

function pageLib() {
  const desc = (el) => {
    if (!el || el.nodeType !== 1) return String(el);
    let s = el.tagName.toLowerCase();
    if (el.id) s += '#' + el.id;
    const cls = typeof el.className == 'string' ? el.className.trim().split(/\s+/).filter(Boolean) : [];
    if (cls.length) s += '.' + cls.slice(0, 4).join('.') + (cls.length > 4 ? '...' : '');
    return s;
  };
  const clip = (t, n = 60) => (t || '').replace(/\s+/g, ' ').trim().slice(0, n);
  const label = (el) => clip(el.getAttribute('aria-label') || el.textContent || el.value || el.getAttribute('placeholder') || '', 50);

  let ctx = null;
  function parseColor(str) {
    let m = /^rgba?\(([^)]+)\)$/.exec(str);
    if (m) {
      const p = m[1].split(/[\s,/]+/).filter(Boolean);
      const a = p[3] == null ? 1 : p[3].endsWith('%') ? parseFloat(p[3]) / 100 : parseFloat(p[3]);
      return { r: +p[0], g: +p[1], b: +p[2], a };
    }
    m = /^color\(srgb ([\d.e-]+) ([\d.e-]+) ([\d.e-]+)(?: \/ ([\d.]+%?))?\)$/.exec(str);
    if (m) {
      const a = m[4] == null ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
      return { r: m[1] * 255, g: m[2] * 255, b: m[3] * 255, a };
    }
    // Anything else (oklch, lab ...): let a canvas convert it.
    if (!ctx) { const c = document.createElement('canvas'); c.width = c.height = 1; ctx = c.getContext('2d', { willReadFrequently: true }); }
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = 'rgba(0,0,0,0)';
    ctx.fillStyle = str;
    ctx.fillRect(0, 0, 1, 1);
    const d = ctx.getImageData(0, 0, 1, 1).data;
    return { r: d[0], g: d[1], b: d[2], a: d[3] / 255 };
  }
  const over = (top, under) => ({ r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a), b: top.b * top.a + under.b * (1 - top.a), a: 1 });
  const lum = (c) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };
  const css = (c) => `rgb(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)})`;

  // The colour behind an element: its own and its ancestors' backgrounds blended
  // down to the first opaque one. Says why when the figure is only an estimate.
  function backdrop(el) {
    const layers = [];
    const why = [];
    let opaque = false;
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.backgroundImage && cs.backgroundImage !== 'none') why.push('background image or gradient on ' + desc(n));
      const bf = cs.backdropFilter || cs.webkitBackdropFilter;
      if (bf && bf !== 'none') why.push('backdrop filter on ' + desc(n));
      const c = parseColor(cs.backgroundColor);
      if (c.a > 0) layers.push(c);
      if (c.a >= 0.999) { opaque = true; break; }
    }
    let base = { r: 255, g: 255, b: 255, a: 1 };
    if (!opaque) {
      const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
      const c = bg ? parseColor(bg) : null;
      if (c && c.a >= 0.999) base = c;
      why.push('nothing opaque behind the text, assumed ' + (c && c.a >= 0.999 ? 'the page colour --bg' : 'white'));
    }
    let out = base;
    for (let i = layers.length - 1; i >= 0; i--) out = over(layers[i], out);
    return { color: out, why };
  }

  function revealState(sel) {
    const root = document.querySelector(sel);
    if (!root) return ['selector not found'];
    const bad = [];
    for (let n = root; n && n.nodeType === 1; n = n.parentElement) {
      const o = +getComputedStyle(n).opacity;
      if (o < 1) bad.push(`${desc(n)} opacity ${o.toFixed(2)}`);
    }
    const sec = root.closest('section') || root;
    for (const n of sec.querySelectorAll('h1,h2,h3,h4,h5,h6,.reveal-item')) {
      const o = +getComputedStyle(n).opacity;
      if (o < 1) bad.push(`${desc(n)} opacity ${o.toFixed(2)}`);
    }
    return bad;
  }

  function measure(sel, controlsSel) {
    const de = document.documentElement;
    const out = {
      theme: de.classList.contains('dark') ? 'dark' : 'light',
      document: { scrollWidth: de.scrollWidth, clientWidth: de.clientWidth, overflow: de.scrollWidth > de.clientWidth, offenders: [] },
    };
    const sticking = (scope, right, cap) => {
      const set = new Map();
      for (const el of scope.querySelectorAll('*')) {
        const r = el.getBoundingClientRect();
        if (!r.width && !r.height) continue;
        if (getComputedStyle(el).position === 'fixed') continue;
        if (r.right - right > 0.5) set.set(el, r.right - right);
      }
      const list = [];
      for (const [el, px] of set) {
        if (set.has(el.parentElement)) continue; // report where the overflow starts
        let inScroller = false;
        for (let n = el.parentElement; n && n !== scope && n !== de; n = n.parentElement) {
          if (getComputedStyle(n).overflowX !== 'visible') { inScroller = true; break; }
        }
        list.push({ el: desc(el), px: Math.round(px), inScroller, text: clip(el.textContent, 40) });
      }
      return list.sort((a, b) => b.px - a.px).slice(0, cap);
    };
    if (out.document.overflow) out.document.offenders = sticking(document.body, de.clientWidth, 15);

    const root = document.querySelector(sel);
    out.found = !!root;
    if (!root) return out;
    const rr = root.getBoundingClientRect();
    out.selector = {
      width: Math.round(rr.width), height: Math.round(rr.height),
      scrollWidth: root.scrollWidth, clientWidth: root.clientWidth, overflow: root.scrollWidth > root.clientWidth,
      offenders: sticking(root, rr.right, 15),
    };

    // Hidden things: the topmost hidden element of each hidden branch.
    const hidden = [];
    let hiddenCount = 0;
    const hiddenSet = new Set();
    for (const el of root.querySelectorAll('*')) {
      if (/^(SCRIPT|STYLE|TEMPLATE|OPTION)$/.test(el.tagName)) continue;
      let p = el.parentElement, under = false;
      for (; p && p !== root; p = p.parentElement) if (hiddenSet.has(p)) { under = true; break; }
      if (under) continue;
      const cs = getComputedStyle(el);
      const why = cs.display === 'none' ? 'display: none' : cs.visibility === 'hidden' ? 'visibility: hidden' : cs.opacity === '0' ? 'opacity: 0' : '';
      if (!why) continue;
      hiddenSet.add(el);
      // An empty element (an error line with no error yet) hides no content.
      const empty = !el.textContent.trim() && !el.querySelector('img,svg,input,button,select,textarea');
      if (!empty) hiddenCount++;
      if (hidden.length < 20) hidden.push({ el: desc(el), why, text: clip(el.textContent, 40), empty });
    }
    const ancestors = [];
    for (let n = root; n && n.nodeType === 1; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 1) ancestors.push({ el: desc(n), display: cs.display, visibility: cs.visibility, opacity: +cs.opacity });
    }
    out.hidden = { count: hiddenCount, items: hidden, selectorOrAncestors: ancestors };

    // Controls: size here, accessible names are added by the tool from Chrome's accessibility tree.
    out.controls = [...root.querySelectorAll(controlsSel)].map((el, index) => {
      const r = el.getBoundingClientRect();
      const onlyTabindex = !el.matches('button, a[href], input, select, textarea, [role=button], [role=radio], [role=tab]');
      return {
        index, el: desc(el), text: label(el), w: Math.round(r.width), h: Math.round(r.height),
        rendered: r.width > 0 || r.height > 0,
        skip: onlyTabindex && el.getAttribute('tabindex') === '-1', // a focus target, not a control
        disabled: !!el.disabled,
      };
    });

    // Contrast of every visible text run, once per parent element.
    const seen = new Set();
    const low = [];
    let checked = 0;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let t = walker.nextNode(); t; t = walker.nextNode()) {
      const el = t.parentElement;
      if (!el || seen.has(el) || !t.data.trim() || /^(SCRIPT|STYLE|OPTION)$/.test(el.tagName)) continue;
      seen.add(el);
      const range = document.createRange();
      range.selectNodeContents(t);
      const rects = [...range.getClientRects()].filter((r) => r.width > 1 && r.height > 1);
      if (!rects.length) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden') continue;
      let alpha = 1;
      for (let n = el; n && n.nodeType === 1; n = n.parentElement) alpha *= +getComputedStyle(n).opacity;
      if (alpha === 0) continue;
      checked++;
      const fg = parseColor(cs.color);
      const bg = backdrop(el);
      const fgOn = over(fg, bg.color);
      const L1 = lum(fgOn), L2 = lum(bg.color);
      const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
      const size = parseFloat(cs.fontSize);
      const bold = +cs.fontWeight >= 700;
      const large = size >= 24 || (size >= 18.66 && bold);
      const required = large ? 3 : 4.5;
      const why = bg.why.slice();
      if (alpha < 1) why.push('opacity ' + alpha.toFixed(2) + ' on the text or an ancestor');
      if (ratio < required) {
        low.push({ text: clip(t.data, 50), el: desc(el), ratio: Math.round(ratio * 100) / 100, required, fg: css(fgOn), bg: css(bg.color), fontSize: size, bold, estimate: why.length > 0, why: [...new Set(why)].slice(0, 3) });
      }
    }
    low.sort((a, b) => a.ratio - b.ratio);
    out.contrast = { checked, lowCount: low.length, low: low.slice(0, 20) };
    return out;
  }

  function rect(sel) {
    const el = document.querySelector(sel);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height, vx: r.left, vy: r.top };
  }

  function focusInfo() {
    const a = document.activeElement;
    if (!a || a === document.body || a === document.documentElement) return { el: 'body', text: '', insideSelector: false };
    const cs = getComputedStyle(a);
    return {
      el: desc(a), text: label(a), focusVisibleMatches: a.matches(':focus-visible'),
      outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`, boxShadow: cs.boxShadow,
    };
  }

  return { desc, revealState, measure, rect, focusInfo };
}

// ── the run ─────────────────────────────────────────────────────────────

async function main(o, report) {
  const wsUrl = await launchChrome(o);
  const cdp = (proc.cdp = await CDP.connect(wsUrl));
  report.chrome = (await cdp.send('Browser.getVersion')).product;
  const { targetInfos } = await cdp.send('Target.getTargets');
  const page = targetInfos.find((t) => t.type === 'page');
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId: page.targetId, flatten: true });
  const send = (m, p) => cdp.send(m, p, sessionId);

  // Everything the page does is recorded from here on.
  const requests = new Map();
  let loaded = false, stepping = false, docStatus = null, docRequestId = null;
  const waiters = [];
  cdp.on((method, p, sid) => {
    if (sid !== sessionId) return;
    if (method === 'Runtime.consoleAPICalled' && ['error', 'warning', 'assert'].includes(p.type)) {
      const text = p.args.map((a) => a.value ?? a.description ?? a.unserializableValue ?? a.type).join(' ');
      const f = p.stackTrace?.callFrames?.[0];
      report.console.push({ type: p.type === 'warning' ? 'warning' : 'error', text, source: f ? `${f.url}:${f.lineNumber + 1}` : '' });
    } else if (method === 'Runtime.exceptionThrown') {
      const d = p.exceptionDetails;
      report.exceptions.push({ text: d.exception?.description || d.text, source: d.url ? `${d.url}:${d.lineNumber + 1}` : '' });
    } else if (method === 'Log.entryAdded' && ['error', 'warning'].includes(p.entry.level)) {
      if (p.entry.url && isBlocked(p.entry.url)) return;
      report.console.push({ type: p.entry.level, text: p.entry.text, source: p.entry.url || p.entry.source });
    } else if (method === 'Network.requestWillBeSent') {
      const { url, method: verb } = p.request;
      if (p.type === 'Document' && p.loaderId === p.requestId && !docRequestId) docRequestId = p.requestId;
      if (/^(data|blob):/.test(url)) return;
      const r = { method: verb, url, type: p.type, initiator: initiatorText(p.initiator), fromDemo: fromDemo(p.initiator, url), afterLoad: loaded, duringSteps: stepping };
      requests.set(p.requestId, r);
      if (loaded && !isBlocked(url)) report.network.afterLoad.push(r);
    } else if (method === 'Network.responseReceived') {
      if (p.requestId === docRequestId) docStatus = p.response.status;
      const r = requests.get(p.requestId);
      if (r && p.response.status >= 400) report.network.failed.push({ method: r.method, url: r.url, status: p.response.status, initiator: r.initiator });
    } else if (method === 'Network.loadingFailed') {
      const r = requests.get(p.requestId);
      if (!r) return;
      if (isBlocked(r.url)) report.network.blocked.push(r.url);
      else if (!p.canceled) report.network.failed.push({ method: r.method, url: r.url, error: p.errorText, initiator: r.initiator });
    } else if (method === 'Page.loadEventFired') {
      loaded = true;
    } else if (method === 'Page.javascriptDialogOpening') {
      report.warnings.push(`the page opened a ${p.type} dialog: "${p.message}" (dismissed)`);
      send('Page.handleJavaScriptDialog', { accept: false }).catch(() => {});
    } else if (method === 'Fetch.requestPaused') {
      send('Fetch.failRequest', { requestId: p.requestId, errorReason: 'BlockedByClient' }).catch(() => {});
    }
    for (const w of waiters.slice()) if (w.method === method) { waiters.splice(waiters.indexOf(w), 1); w.resolve(p); }
  });
  const waitFor = (method) => new Promise((resolve) => waiters.push({ method, resolve }));

  await Promise.all([
    send('Page.enable'), send('Runtime.enable'), send('Network.enable'), send('Log.enable'),
    send('DOM.enable'), send('Accessibility.enable'),
  ]);
  // Async stacks let a request started from a timer or promise still be traced to the demo's script.
  await send('Debugger.enable');
  await send('Debugger.setSkipAllPauses', { skip: true });
  await send('Debugger.setAsyncCallStackDepth', { maxDepth: 32 });
  await send('CSS.enable');
  await send('Fetch.enable', { patterns: BLOCK.map((b) => ({ urlPattern: `*${b}*` })) });
  await send('Network.setCacheDisabled', { cacheDisabled: true });
  const mobile = o.width < 768;
  await send('Emulation.setDeviceMetricsOverride', { width: o.width, height: o.height, deviceScaleFactor: 1, mobile });
  if (mobile) await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await send('Emulation.setEmulatedMedia', { features: [
    { name: 'prefers-color-scheme', value: o.theme },
    { name: 'prefers-reduced-motion', value: o.reducedMotion ? 'reduce' : 'no-preference' },
  ] });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `try { localStorage.setItem('nunik-theme', ${JSON.stringify(o.theme)}); } catch (e) {}` });
  if (!o.js) await send('Emulation.setScriptExecutionDisabled', { value: true });

  // Load.
  const onLoad = waitFor('Page.loadEventFired');
  const nav = await send('Page.navigate', { url: o.url });
  if (nav.errorText) throw new ToolError(`could not load ${o.url}: ${nav.errorText} (is the local server running?)`);
  await onLoad;
  report.status = docStatus;
  if (docStatus >= 400) report.problems.push(`the page returned HTTP ${docStatus}`);

  const lib = `(${pageLib.toString()})()`;
  const evaluate = async (expr, { byValue = true, await: aw = true } = {}) => {
    const call = send('Runtime.evaluate', { expression: expr, returnByValue: byValue, awaitPromise: aw, objectGroup: 'shot', userGesture: false });
    const r = await Promise.race([call, sleep(10000).then(() => { throw new PageError(`page evaluation did not finish in 10 s: ${expr.slice(0, 80)}`); })]);
    if (r.exceptionDetails) {
      const d = r.exceptionDetails;
      throw new PageError(d.exception?.description?.split('\n')[0] || d.text);
    }
    return byValue ? r.result.value : r.result;
  };
  // With JavaScript off the page runs no timers or animation frames, so wait from here instead.
  const frames = () => (o.js ? evaluate('new Promise((r) => { const t = setTimeout(r, 500); requestAnimationFrame(() => requestAnimationFrame(() => { clearTimeout(t); r(); })); })') : sleep(100));
  const settle = async (ms = SETTLE_MS) => { await sleep(ms); await frames(); };
  const sel = JSON.stringify(o.selector);

  const theme = await evaluate(`document.documentElement.classList.contains('dark') ? 'dark' : 'light'`);
  report.options.actualTheme = theme;
  if (theme !== o.theme) report.warnings.push(`asked for the ${o.theme} theme but the page shows ${theme}${o.js ? '' : ' (with JavaScript off the page shows its HTML default)'}`);
  const variant = `${o.width}-${theme}${o.js ? '' : '-nojs'}${o.reducedMotion ? '-reduced' : ''}`;
  fs.mkdirSync(o.out, { recursive: true });
  report.reportFile = path.join(o.out, `report-${variant}.json`);

  const found = await evaluate(`!!document.querySelector(${sel})`);
  if (!found) report.problems.push(`selector ${o.selector} is not on the page`);

  // Make sure the content is really painted: in view, fonts in, scroll reveal finished.
  async function painted(scroll) {
    if (!found) return;
    if (scroll) await evaluate(`document.querySelector(${sel}).scrollIntoView({ block: 'start', behavior: 'instant' })`);
    await evaluate('document.fonts ? document.fonts.ready.then(() => true) : true');
    const t0 = Date.now();
    let still = [];
    while (Date.now() - t0 < REVEAL_CAP_MS) {
      still = await evaluate(`${lib}.revealState(${sel})`);
      if (!still.length) break;
      await sleep(100);
    }
    report.reveal.push({ waitedMs: Date.now() - t0, capped: still.length > 0, stillHidden: still.slice(0, 10) });
    if (still.length) report.warnings.push(`content still not fully visible after ${REVEAL_CAP_MS} ms: ${still.slice(0, 3).join('; ')}`);
    await settle(150);
  }

  // The selector's markup, and the demo root's ([data-demo] inside it) when there is one.
  const hash = (h) => crypto.createHash('sha256').update(h).digest('hex').slice(0, 16);
  async function markup() {
    if (!found) return null;
    const { html, demo } = await evaluate(`(() => { const el = document.querySelector(${sel}); const d = el.matches('[data-demo]') ? el : el.querySelector('[data-demo]'); return { html: el.outerHTML, demo: d ? d.outerHTML : null }; })()`);
    const out = { length: html.length, hash: hash(html) };
    if (demo !== null) out.demoRoot = { length: demo.length, hash: hash(demo) };
    Object.defineProperty(out, 'html', { value: html, enumerable: false });
    return out;
  }

  // Where two versions of the markup first part, with a little context either side.
  function firstDifference(a, b) {
    let i = 0;
    while (i < a.length && i < b.length && a[i] === b[i]) i++;
    let ea = a.length, eb = b.length;
    while (ea > i && eb > i && a[ea - 1] === b[eb - 1]) { ea--; eb--; }
    const cut = (t, from, to) => t.slice(Math.max(0, from - 40), Math.min(t.length, to + 40, from + 300));
    return { at: i, start: cut(a, i, ea), end: cut(b, i, eb) };
  }

  async function checks(at) {
    const m = await evaluate(`${lib}.measure(${sel}, ${JSON.stringify(CONTROLS)})`);
    if (m.found) {
      // Accessible names come from Chrome's own accessibility tree.
      const arr = await evaluate(`Array.from(document.querySelector(${sel}).querySelectorAll(${JSON.stringify(CONTROLS)}))`, { byValue: false });
      const { result: props } = await send('Runtime.getProperties', { objectId: arr.objectId, ownProperties: true });
      for (const prop of props) {
        const c = m.controls[+prop.name];
        if (!c || !prop.value?.objectId) continue;
        try {
          const { nodes } = await send('Accessibility.getPartialAXTree', { objectId: prop.value.objectId, fetchRelatives: false });
          const n = nodes.find((x) => !x.ignored) || nodes[0];
          c.role = n?.role?.value || '';
          c.name = n?.ignored ? '' : (n?.name?.value || '').trim();
          c.ignored = !!n?.ignored;
        } catch { c.name = null; }
      }
      const real = m.controls.filter((c) => !c.skip && c.rendered);
      m.smallTargets = real.filter((c) => c.h < 44).slice(0, 20).map(({ el, text, w, h }) => ({ el, text, w, h }));
      m.smallTargetCount = real.filter((c) => c.h < 44).length;
      m.unnamed = real.filter((c) => c.name === '' && !c.ignored).map(({ el, role, w, h }) => ({ el, role, w, h }));
      m.controlCount = real.length;
      delete m.controls;
    }
    m.markup = await markup();
    m.focus = await focusInfo();
    const prev = report.checks.at(-1);
    const key = JSON.stringify({ ...m, focus: null });
    if (prev && prev._key === key) report.checks.push({ at, sameAs: prev.at, focus: m.focus, _key: key });
    else report.checks.push({ at, ...m, _key: key });
  }

  async function focusInfo() {
    const info = await evaluate(`${lib}.focusInfo()`);
    if (info.el === 'body') return { ...info, ring: 'nothing focused' };
    info.insideSelector = await evaluate(`!!(document.querySelector(${sel}) && document.querySelector(${sel}).contains(document.activeElement))`);
    // Which style rules draw a ring because of :focus / :focus-visible.
    try {
      const obj = await evaluate('document.activeElement', { byValue: false });
      await send('DOM.getDocument', { depth: 0 });
      const { nodeId } = await send('DOM.requestNode', { objectId: obj.objectId });
      const { matchedCSSRules = [] } = await send('CSS.getMatchedStylesForNode', { nodeId });
      const rules = [];
      for (const m of matchedCSSRules) {
        const sels = m.matchingSelectors.map((i) => m.rule.selectorList.selectors[i].text).filter((t) => /:focus/.test(t));
        const props = m.rule.style.cssProperties.filter((p) => /^(outline|box-shadow)/.test(p.name) && !/^(none|0|0px|initial|unset|inherit|revert|revert-layer)$/.test(p.value.trim()));
        if (sels.length && props.length) rules.push({ selector: sels.join(', '), origin: m.rule.origin, sets: props.map((p) => `${p.name}: ${p.value}`).slice(0, 3) });
      }
      info.ringRules = rules;
      const own = rules.filter((r) => r.origin !== 'user-agent');
      // What is painted now: an outline with a style and width, or a box shadow.
      const [style, width] = info.outline.split(' ');
      info.focusVisible = (style !== 'none' && parseFloat(width) > 0) || (info.boxShadow && info.boxShadow !== 'none');
      if (info.focusVisible) info.ring = own.length ? `visible, from site rule ${own[0].selector}` : rules.length ? "visible, browser's default ring" : 'visible, but no :focus rule draws it (it may be the normal style)';
      else info.ring = `NOT visible${info.focusVisibleMatches ? '' : ' (focus did not come from the keyboard, so :focus-visible does not apply)'}`;
    } catch (e) {
      info.ring = `could not read focus styles: ${e.message}`;
    }
    return info;
  }

  // Fixed page chrome (nav, "Book a call", cursor dot) is painted at the wrong place in a capture
  // taller than the viewport, so it is hidden for the moment of a capture only. Backgrounds
  // behind the page (negative z-index) stay: the demo is seen over them.
  const hideFixed = () => evaluate(`(() => {
    const root = document.querySelector(${sel}); let n = 0;
    for (const el of document.body.querySelectorAll('*')) {
      if (root && (root.contains(el) || el.contains(root))) continue;
      const cs = getComputedStyle(el);
      if ((cs.position === 'fixed' || cs.position === 'sticky') && !(parseInt(cs.zIndex) < 0)) { el.setAttribute('data-shot-hide', ''); n++; }
    }
    const st = document.createElement('style'); st.id = 'shot-hide-style';
    st.textContent = '[data-shot-hide],[data-shot-hide] *{visibility:hidden!important;opacity:0!important;transition:none!important;animation:none!important}';
    document.head.append(st);
    return n;
  })()`);
  const showFixed = () => evaluate(`(() => { document.getElementById('shot-hide-style')?.remove(); for (const el of document.querySelectorAll('[data-shot-hide]')) el.removeAttribute('data-shot-hide'); })()`);

  async function shot(name) {
    if (!found) throw new PageError(`cannot screenshot: ${o.selector} is not on the page`);
    await evaluate('document.fonts ? document.fonts.ready.then(() => true) : true');
    await frames();
    const r = await evaluate(`${lib}.rect(${sel})`);
    if (!r || r.w < 1 || r.h < 1) throw new PageError(`${o.selector} has no size, nothing to capture`);
    const clipped = r.h > MAX_SHOT_HEIGHT;
    const file = path.join(o.out, `${name}-${variant}.png`);
    const hiddenFixed = await hideFixed();
    let data;
    try {
      ({ data } = await send('Page.captureScreenshot', {
        format: 'png', captureBeyondViewport: true, fromSurface: true,
        clip: { x: Math.max(0, r.x), y: Math.max(0, r.y), width: Math.ceil(r.w), height: Math.ceil(Math.min(r.h, MAX_SHOT_HEIGHT)), scale: 1 },
      }));
    } finally {
      await showFixed();
    }
    const buf = Buffer.from(data, 'base64');
    fs.writeFileSync(file, buf);
    const blank = looksBlank(buf);
    const info = { name, file, width: Math.ceil(r.w), height: Math.ceil(Math.min(r.h, MAX_SHOT_HEIGHT)), fullHeight: Math.ceil(r.h), clipped, looksBlank: blank, fixedElementsHidden: hiddenFixed };
    report.shots.push(info);
    if (clipped) report.warnings.push(`screenshot ${name} clipped at ${MAX_SHOT_HEIGHT} px (element is ${Math.ceil(r.h)} px tall)`);
    if (blank) report.warnings.push(`screenshot ${name} looks blank (almost one colour): check it by eye`);
    await settle(100); // the capture can resize the view for a moment
    await checks(`shot:${name}`);
    return info;
  }

  // ── steps ──
  const KEYS = {
    Enter: [13, 'Enter', '\r'], Tab: [9, 'Tab'], ' ': [32, 'Space', ' '], Space: [32, 'Space', ' '], Escape: [27, 'Escape'],
    Backspace: [8, 'Backspace'], Delete: [46, 'Delete'], Home: [36, 'Home'], End: [35, 'End'], PageUp: [33, 'PageUp'], PageDown: [34, 'PageDown'],
    ArrowLeft: [37, 'ArrowLeft'], ArrowUp: [38, 'ArrowUp'], ArrowRight: [39, 'ArrowRight'], ArrowDown: [40, 'ArrowDown'],
  };
  const MODS = { Alt: 1, Control: 2, Ctrl: 2, Meta: 4, Cmd: 4, Shift: 8 };

  async function pressKey(combo) {
    const parts = combo === ' ' || combo.length === 1 ? [combo] : combo.split('+');
    let key = parts.pop();
    if (key === '' && combo.endsWith('+')) key = '+';
    let modifiers = 0;
    for (const m of parts) { if (!MODS[m]) throw new PageError(`unknown modifier "${m}" in key "${combo}"`); modifiers |= MODS[m]; }
    let def = KEYS[key];
    if (!def) {
      if (key.length !== 1) throw new PageError(`unknown key "${key}"`);
      const up = key.toUpperCase();
      def = [up.charCodeAt(0), /[a-z]/i.test(key) ? `Key${up}` : /\d/.test(key) ? `Digit${key}` : '', key];
    }
    const [keyCode, code, text] = def;
    const k = key === 'Space' ? ' ' : key;
    const withText = text && !(modifiers & (MODS.Control | MODS.Meta | MODS.Alt));
    await send('Input.dispatchKeyEvent', { type: withText ? 'keyDown' : 'rawKeyDown', key: k, code, windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode, modifiers, ...(withText ? { text, unmodifiedText: text } : {}) });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode, modifiers });
  }

  async function stableRect(css) {
    let last = null;
    for (let i = 0; i < 20; i++) {
      const r = await evaluate(`${lib}.rect(${JSON.stringify(css)})`);
      if (!r) throw new PageError(`no element matches ${css}`);
      if (last && Math.abs(last.vx - r.vx) < 0.5 && Math.abs(last.vy - r.vy) < 0.5) return r;
      last = r;
      await sleep(60);
    }
    return last;
  }

  async function runStep(s, out) {
    if ('shot' in s) out.file = (await shot(String(s.shot))).file;
    else if ('click' in s) {
      const css = JSON.stringify(s.click);
      const exists = await evaluate(`!!document.querySelector(${css})`);
      if (!exists && s.ifPresent) { out.skipped = 'not on the page'; return; }
      if (!exists) throw new PageError(`no element matches ${s.click}`);
      await evaluate(`document.querySelector(${css}).scrollIntoView({ block: 'center', behavior: 'instant' })`);
      const r = await stableRect(s.click);
      if (r.w < 1 || r.h < 1) throw new PageError(`${s.click} has no size, cannot click it`);
      const x = r.vx + r.w / 2, y = r.vy + r.h / 2;
      const cover = await evaluate(`(() => { const el = document.querySelector(${css}); const hit = document.elementFromPoint(${x}, ${y}); return !hit || el.contains(hit) ? null : (${lib}).desc(hit); })()`);
      if (cover) { out.coveredBy = cover; report.warnings.push(`step ${out.i}: the centre of ${s.click} is covered by ${cover}, the click landed there`); }
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 });
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 });
    } else if ('key' in s) {
      const times = Math.max(1, s.times | 0 || 1);
      const trail = [];
      for (let i = 0; i < times; i++) {
        await pressKey(String(s.key));
        if (times > 1) { await sleep(40); trail.push(await evaluate(`(() => { const f = (${lib}).focusInfo(); return f.el + (f.text ? ' "' + f.text + '"' : ''); })()`)); }
      }
      if (trail.length) out.trail = trail;
    } else if ('type' in s) {
      for (const ch of String(s.type)) {
        await send('Input.dispatchKeyEvent', { type: 'keyDown', key: ch, text: ch, unmodifiedText: ch });
        await send('Input.dispatchKeyEvent', { type: 'keyUp', key: ch });
      }
    } else if ('set' in s) {
      const ok = await evaluate(`(() => {
        const el = document.querySelector(${JSON.stringify(s.set)});
        if (!el) return false;
        const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, ${JSON.stringify(String(s.value))});
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
      })()`);
      if (!ok) throw new PageError(`no element matches ${s.set}`);
    } else if ('focus' in s) {
      const ok = await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(s.focus)}); if (!el) return false; el.focus(); return true; })()`);
      if (!ok) throw new PageError(`no element matches ${s.focus}`);
    } else if ('wait' in s) await sleep(Number(s.wait) || 0);
    else if ('scroll' in s) {
      const ok = await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(s.scroll)}); if (!el) return false; el.scrollIntoView({ block: 'center', behavior: 'instant' }); return true; })()`);
      if (!ok) throw new PageError(`no element matches ${s.scroll}`);
    } else if ('eval' in s) {
      out.result = await evaluate(`(async () => { const v = await (${s.eval}\n); try { return v === undefined ? null : JSON.parse(JSON.stringify(v)); } catch (e) { return String(v); } })()`);
    } else if ('expect' in s) {
      const v = await evaluate(`(async () => !!(await (${s.expect}\n)))()`);
      out.result = v;
      if (!v) { out.failed = true; report.problems.push(`step ${out.i}: expectation failed: ${s.expect}`); }
    }
  }

  // ── go ──
  await settle(300);
  await painted(true);
  const start = await markup();
  await checks('start');
  const steps = o.steps || [{ shot: 'static' }, { click: '[data-dm-run]', ifPresent: true }, { shot: 'live' }];
  stepping = true;
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i];
    const out = { i: i + 1, step: Object.fromEntries(Object.entries(s).filter(([k]) => k !== 'ifPresent')), ok: true };
    const t0 = Date.now();
    try {
      await runStep(s, out);
    } catch (e) {
      if (!(e instanceof PageError)) throw e;
      out.ok = false;
      out.error = e.message;
      report.problems.push(`step ${i + 1} (${JSON.stringify(out.step)}): ${e.message}`);
    }
    if (!('wait' in s)) await settle();
    if (!('shot' in s) && !('wait' in s)) out.focus = await evaluate(`(() => { const f = (${lib}).focusInfo(); return f.el + (f.text ? ' "' + f.text + '"' : ''); })()`);
    out.ms = Date.now() - t0;
    report.steps.push(out);
  }
  stepping = false;
  if (!o.steps && found) {
    const live = await evaluate(`!!document.querySelector(${sel} + ' .dm-live, ' + ${sel} + '.dm-live')`);
    const hasRun = report.steps[1] && !report.steps[1].skipped;
    if (hasRun && !live) report.warnings.push(`pressing [data-dm-run] did not make the demo live (no .dm-live)${o.js ? '' : ', as expected with JavaScript off'}`);
    if (!hasRun) report.warnings.push('no [data-dm-run] button inside the page, only the static example was captured');
  }
  await checks('end');
  const end = await markup();
  report.markup = { start, end, restored: !!(start && end && start.hash === end.hash) };
  if (start?.demoRoot && end?.demoRoot) report.markup.demoRootRestored = start.demoRoot.hash === end.demoRoot.hash;
  if (start && end && !report.markup.restored) report.markup.firstDifference = firstDifference(start.html, end.html);
  report.focus = report.checks.at(-1).focus;

  if (o.full) {
    // Scroll the whole page once so every reveal plays, then capture it.
    const { sh, vh } = await evaluate('({ sh: document.documentElement.scrollHeight, vh: innerHeight })');
    for (let y = 0; y < sh; y += vh * 0.7) { await evaluate(`scrollTo(0, ${Math.round(y)})`); await sleep(120); }
    const t0 = Date.now();
    while (Date.now() - t0 < REVEAL_CAP_MS && await evaluate(`[...document.querySelectorAll('.reveal-item')].some((e) => +getComputedStyle(e).opacity < 1)`)) await sleep(100);
    const size = await evaluate('({ w: document.documentElement.clientWidth, h: document.documentElement.scrollHeight })');
    const h = Math.min(size.h, MAX_FULL_HEIGHT);
    await hideFixed();
    let data;
    try {
      ({ data } = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, fromSurface: true, clip: { x: 0, y: 0, width: size.w, height: h, scale: 1 } }));
    } finally {
      await showFixed();
    }
    const file = path.join(o.out, `full-${variant}.png`);
    fs.writeFileSync(file, Buffer.from(data, 'base64'));
    report.shots.push({ name: 'full', file, width: size.w, height: h, fullHeight: size.h, clipped: size.h > h });
    if (size.h > h) report.warnings.push(`full-page screenshot clipped at ${MAX_FULL_HEIGHT} px (page is ${size.h} px)`);
  }
  await settle(300); // let late console messages and requests arrive
}

class PageError extends Error {}

function initiatorText(init) {
  if (!init) return '';
  // The first frame with a script URL, following async parents (timers, promises).
  let f = null;
  for (let s = init.stack; !f && s; s = s.parent) f = s.callFrames?.find((c) => c.url);
  if (f) return `${init.type} ${f.url}:${f.lineNumber + 1}`;
  return init.url ? `${init.type} ${init.url}${init.lineNumber != null ? ':' + (init.lineNumber + 1) : ''}` : init.type;
}

function fromDemo(init, url) {
  if (/\/demos\//.test(url)) return true;
  if (init?.url && /\/demos\//.test(init.url)) return true;
  for (let s = init?.stack; s; s = s.parent) if (s.callFrames?.some((f) => /\/demos\//.test(f.url))) return true;
  return false;
}

// ── a tiny PNG reader, only to warn about blank screenshots ─────────────

function looksBlank(buf) {
  try {
    const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20), depth = buf[24], type = buf[25];
    if (depth !== 8 || (type !== 6 && type !== 2) || buf[28] !== 0) return false;
    const idat = [];
    for (let p = 8; p < buf.length;) {
      const len = buf.readUInt32BE(p), kind = buf.toString('ascii', p + 4, p + 8);
      if (kind === 'IDAT') idat.push(buf.subarray(p + 8, p + 8 + len));
      p += 12 + len;
    }
    const raw = zlib.inflateSync(Buffer.concat(idat));
    const bpp = type === 6 ? 4 : 3, stride = w * bpp;
    let prev = Buffer.alloc(stride), cur = Buffer.alloc(stride);
    const counts = new Map();
    let total = 0;
    for (let y = 0; y < h; y++) {
      const f = raw[y * (stride + 1)], row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
      for (let i = 0; i < stride; i++) {
        const a = i >= bpp ? cur[i - bpp] : 0, b = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
        let v = row[i];
        if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
        else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
        cur[i] = v & 255;
      }
      if (y % 3 === 0) for (let x = 0; x < w; x += 3) {
        const k = ((cur[x * bpp] >> 4) << 8) | ((cur[x * bpp + 1] >> 4) << 4) | (cur[x * bpp + 2] >> 4);
        counts.set(k, (counts.get(k) || 0) + 1);
        total++;
      }
      [prev, cur] = [cur, prev];
    }
    const top = Math.max(...counts.values());
    return total > 0 && (total - top) / total < 0.004; // under 0.4 % of pixels differ from the main colour
  } catch {
    return false;
  }
}

// ── summary ─────────────────────────────────────────────────────────────

const flat = (t) => t.replace(/\s+/g, ' ').slice(0, 160);

function summarise(o, report) {
  const rel = (f) => path.relative(process.cwd(), f) || f;
  const L = [];
  L.push(`shot ${o.url}`);
  L.push(`  ${o.width}x${o.height}, ${report.options.actualTheme || o.theme} theme, JavaScript ${o.js ? 'on' : 'off'}${o.reducedMotion ? ', reduced motion' : ''}, selector ${o.selector}, HTTP ${report.status ?? '?'}`);
  for (const s of report.shots) L.push(`  shot ${s.name}: ${rel(s.file)} (${s.width}x${s.height}${s.clipped ? ', clipped' : ''}${s.looksBlank ? ', LOOKS BLANK' : ''})`);
  const failedSteps = report.steps.filter((s) => !s.ok || s.failed).length;
  L.push(`  steps: ${report.steps.length} run, ${failedSteps} failed`);
  const errors = report.console.filter((c) => c.type === 'error').length;
  L.push(`  console: ${errors} errors, ${report.console.length - errors} warnings, ${report.exceptions.length} uncaught exceptions`);
  const demoReqs = report.network.afterLoad.filter((r) => r.fromDemo).length;
  L.push(`  network after load: ${report.network.afterLoad.length} requests (${demoReqs} from the demo); failed: ${report.network.failed.length}; analytics blocked: ${report.network.blocked.length}`);
  const full = report.checks.filter((c) => !c.sameAs && c.found !== undefined);
  for (const c of full) {
    const parts = [`document overflow ${c.document.overflow ? 'YES' : 'no'}`];
    if (c.found) {
      parts.push(`selector overflow ${c.selector.overflow ? 'YES' : 'no'}${c.selector.offenders.length ? ` (${c.selector.offenders.length} sticking out)` : ''}`);
      parts.push(`${c.smallTargetCount}/${c.controlCount} controls under 44 px`, `${c.unnamed.length} unnamed`);
      parts.push(`${c.contrast.lowCount} low-contrast texts${c.contrast.low.some((x) => x.estimate) ? ' (some estimated)' : ''}`, `${c.hidden.count} hidden with content${c.hidden.selectorOrAncestors.length ? ', SELECTOR OR ANCESTOR NOT FULLY VISIBLE' : ''}`);
    }
    L.push(`  checks at ${c.at}: ${parts.join(', ')}`);
  }
  const m = report.markup;
  if (m?.start) L.push(`  markup: start ${m.start.length} chars #${m.start.hash}, end ${m.end.length} chars #${m.end.hash}, restored: ${m.restored}${'demoRootRestored' in m ? `, demo root restored: ${m.demoRootRestored}` : ''}`);
  if (m?.firstDifference) L.push(`  markup first differs at char ${m.firstDifference.at}: start "${flat(m.firstDifference.start)}" / end "${flat(m.firstDifference.end)}"`);
  if (report.focus) L.push(`  focus at end: ${report.focus.el}${report.focus.text ? ` "${report.focus.text}"` : ''} (ring: ${report.focus.ring})`);
  L.push(`  report: ${rel(report.reportFile || '')}`);
  for (const w of report.warnings) L.push(`WARN ${w}`);
  for (const p of report.problems) L.push(`PROBLEM ${p}`);
  L.push(`exit ${report.exitCode}`);
  return L.join('\n');
}

function collectProblems(report) {
  for (const c of report.console.filter((x) => x.type === 'error')) report.problems.push(`console error: ${c.text.split('\n')[0].slice(0, 200)}${c.source ? ` (${c.source})` : ''}`);
  for (const e of report.exceptions) report.problems.push(`uncaught exception: ${e.text.split('\n')[0].slice(0, 200)}${e.source ? ` (${e.source})` : ''}`);
  for (const r of report.network.afterLoad.filter((x) => x.fromDemo)) report.problems.push(`network request from the demo after load: ${r.method} ${r.url}`);
}

function writeReport(report) {
  if (!report.reportFile) return;
  const clean = { ...report, checks: report.checks.map(({ _key, ...c }) => c) };
  fs.writeFileSync(report.reportFile, JSON.stringify(clean, null, 2) + '\n');
}

// ── entry ───────────────────────────────────────────────────────────────

const o = parseArgs(process.argv.slice(2));
if (!o.out) {
  const u = new URL(o.url);
  const segs = u.pathname.split('/').filter((s) => s && !/^index\.html?$/.test(s));
  o.out = path.join(REPO, '_preview', '_shots', segs.at(-1) || u.host.replace(/[:]/g, '-'));
}
o.out = path.resolve(o.out);

const report = {
  tool: 'automation/qa/shot.mjs', url: o.url, startedAt: new Date().toISOString(), chrome: null, status: null,
  options: { width: o.width, height: o.height, theme: o.theme, actualTheme: null, reducedMotion: o.reducedMotion, javascript: o.js, selector: o.selector, steps: o.steps ? 'custom' : 'default' },
  reveal: [], shots: [], steps: [], checks: [], markup: null, focus: null,
  console: [], exceptions: [], network: { afterLoad: [], failed: [], blocked: [] },
  warnings: [], problems: [], exitCode: null, reportFile: null,
};

let finished = false;
async function finish(code, extra) {
  if (finished) return;
  finished = true;
  clearTimeout(timer);
  if (extra) report.problems.push(extra);
  report.exitCode = code;
  report.durationMs = Date.now() - Date.parse(report.startedAt);
  try { writeReport(report); } catch (e) { console.log(`PROBLEM tool: could not write the report: ${e.message}`); }
  console.log(summarise(o, report));
  await cleanup();
  process.exit(code);
}

const timer = setTimeout(() => finish(2, `tool: timed out after ${o.timeout} ms`), o.timeout);

main(o, report).then(
  () => {
    collectProblems(report);
    finish(report.problems.length ? 1 : 0);
  },
  (err) => finish(2, `tool: ${err instanceof ToolError || err instanceof PageError ? err.message : err.stack || err}`),
);
