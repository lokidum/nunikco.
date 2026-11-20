// Brand handover kit worked example: the usage rules for each part of a sample kit.
// Pure functions only. Implements rules R2 to R11 of content/brand.workflow.json.
// The colours, typefaces and wordmark are Nunik Co.'s own. Every usage rule here
// (versions, minimum sizes, clear space, limits, what is locked) is an example value.

// The five brand colours, from brand_tokens in the spec. L is the relative luminance (R4).
export const COLOURS = {
  Teal: { hex: '#2D4D4D', rgb: '45, 77, 77', role: 'Brand ground for headers and sections', L: 0.06401 },
  Tan: { hex: '#C3875A', rgb: '195, 135, 90', role: 'Accent: lines, highlights, and large display text on Ink', L: 0.29668 },
  Ink: { hex: '#141619', rgb: '20, 22, 25', role: 'Text, and the dark ground', L: 0.00793 },
  Bone: { hex: '#E1E3E9', rgb: '225, 227, 233', role: 'Light ground, and text on dark grounds', L: 0.76829 },
  Rust: { hex: '#B45E45', rgb: '180, 94, 69', role: 'Accent: the two accent marks in the wordmark, buttons, and large text', L: 0.18138 },
};

// Input options, word for word from the spec.
export const PARTS = ['Logo', 'Colour', 'Type', 'Templates', 'Sign-off'];
export const GROUNDS = ['Bone', 'Ink', 'Teal', 'Tan', 'Rust'];
export const PALETTE = ['Teal', 'Tan', 'Ink', 'Bone', 'Rust'];
export const SIZES = ['Body text', 'Large text (18 pt, or 14 pt bold, and up)'];
export const ROLES = ['Headline', 'Headline emphasis', 'Subheading', 'Body', 'Label'];
export const TEMPLATE_NAMES = ['Flyer', 'Business card', 'Social post'];
export const EDITS = ['Change the wording', 'Swap the photo', 'Change the background colour', 'Change the font', 'Move or resize the logo'];
export const ITEMS = [
  { id: 'logo_files', label: 'Logo files: primary and secondary marks', short: 'Logo files' },
  { id: 'colour_palette', label: 'Colour palette with hex, RGB, CMYK and Pantone values', short: 'Colour palette' },
  { id: 'type_system', label: 'Typography system with weights and pairing rules', short: 'Typography system' },
  { id: 'icons_graphics', label: 'Icon library and graphic templates', short: 'Icons and graphic templates' },
  { id: 'templates', label: 'Editable marketing templates', short: 'Editable marketing templates' },
  { id: 'social', label: 'Social templates and grid', short: 'Social templates and grid' },
  { id: 'guidelines', label: 'Brand usage guidelines as a single PDF', short: 'Usage guidelines' },
  { id: 'ownership', label: 'Written confirmation of who owns the final artwork', short: 'Ownership in writing' },
];

export const DEFAULTS = {
  part: 'Colour',
  logo_ground: 'Teal', logo_width_px: 240,
  text_colour: 'Rust', background_colour: 'Bone', text_size: 'Body text',
  type_role: 'Body', type_px: 16,
  template: 'Flyer', edit: 'Change the font',
  received: ['logo_files', 'colour_palette', 'type_system', 'icons_graphics', 'templates', 'social', 'guidelines'],
};

// Message templates, word for word from the spec's "messages".
export const MSG = {
  logo_use: 'Use the {version} logo on {ground}. Wordmark {wordmark_colour}, {wordmark_contrast}. Accent marks {accent_colour}, {accent_contrast}.',
  logo_use_single: 'Use the {version} logo on {ground}. Wordmark and accent marks both {wordmark_colour}, {wordmark_contrast}.',
  logo_clear: 'Clear space: {clear_space_px} px on every side (15% of the width, rounded up). Example rule.',
  logo_small: 'Too small: below 96 px wide. Do not use the logo at this size; write Nunik Co. in Inter 600 instead.',
  logo_invalid: 'Enter a whole number from 1 to 2000',
  colour_result: '{text_colour} on {background_colour}: {ratio}. {size_label} needs {threshold}. {verdict}.',
  colour_same: 'Same colour: no contrast. 1.00:1. Not allowed.',
  type_result: '{role}: {font}. Line height {line_height_px} px at {type_px} px. {status}.',
  type_invalid: 'Enter a whole number from 1 to 200',
  template_result: '{edit} on a {template}: {verdict}. {rule}',
  signoff_ready: 'Ready to sign off: all 8 items received.',
  signoff_missing: 'Not ready to sign off: {n} missing: {names}.',
};

export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (m, k) => (k in values ? String(values[k]) : m));

// R4: contrast ratio from the given luminances. Symmetric; the same colour gives exactly 1.
export function ratio(a, b) {
  const x = COLOURS[a].L, y = COLOURS[b].L;
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

// R6: truncate (never round) to two decimals. The small epsilon only guards against
// binary floating point putting an exact value such as 1 just under itself.
export const showRatio = (r) => (Math.floor(r * 100 + 1e-9) / 100).toFixed(2) + ':1';

// R3 and R9: a whole number from min to max, or null. Accepts a number or the
// string a number input reports ('' while empty).
export function whole(v, min, max) {
  const n = typeof v == 'number' ? v : typeof v == 'string' && v.trim() !== '' ? Number(v) : NaN;
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
}

// R2: logo version by ground: [version, wordmark colour, accent colour].
export const LOGO_VERSIONS = {
  Bone: ['Primary', 'Ink', 'Rust'],
  Ink: ['Reversed', 'Bone', 'Rust'],
  Teal: ['Reversed on teal', 'Bone', 'Tan'],
  Tan: ['Single colour Ink', 'Ink', 'Ink'],
  Rust: ['Single colour Ink', 'Ink', 'Ink'],
};
export const LOGO_MIN_PX = 96;

// Width of the logo box on screen: the wordmark plus its clear space on both sides.
export const logoBoxPx = (r) => r.width + (r.width_ok ? 2 * r.clear_space_px : 0);

// Caption under the live wordmark. shownPx is the box width the page actually drew:
// on a narrow screen the box is scaled down, so the caption must not claim the full size.
export function logoCaption(r, shownPx) {
  const fits = shownPx >= logoBoxPx(r) - 0.5;
  const clear = r.width_ok ? ' with ' + r.clear_space_px + ' px of clear space' : '';
  return fits
    ? r.ground + ' ground, shown at ' + r.width + ' px wide' + clear + '.'
    : r.ground + ' ground, ' + r.width + ' px wide' + clear + ', drawn to scale to fit this screen.';
}

// R2 and R3. Invalid width: only the message. Otherwise the version and contrasts,
// then either the clear space (96 px and up) or the too-small message.
export function logo(ground, widthInput) {
  const width = whole(widthInput, 1, 2000);
  if (width === null) return { invalid: true, messages: [MSG.logo_invalid] };
  const [version, wm, ac] = LOGO_VERSIONS[ground];
  const single = wm === ac;
  const r = {
    ground, width, version, single,
    wordmark_colour: wm, wordmark_contrast: showRatio(ratio(wm, ground)),
    accent_colour: ac, accent_contrast: single ? null : showRatio(ratio(ac, ground)),
    width_ok: width >= LOGO_MIN_PX,
  };
  r.clear_space_px = r.width_ok ? Math.ceil((width * 15) / 100) : null;
  r.messages = [
    fill(single ? MSG.logo_use_single : MSG.logo_use, r),
    r.width_ok ? fill(MSG.logo_clear, r) : MSG.logo_small,
  ];
  return r;
}

// R5 to R7.
export function colour(text, background, size) {
  const value = ratio(text, background);
  const large = size === SIZES[1];
  const same = text === background;
  const pass = !same && value >= (large ? 3 : 4.5);
  const r = {
    value, same, large,
    ratio: showRatio(value),
    threshold: large ? '3:1' : '4.5:1',
    verdict: pass ? 'Allowed' : 'Not allowed',
    role_text: COLOURS[text].role,
    role_background: COLOURS[background].role,
  };
  r.message = same ? MSG.colour_same : fill(MSG.colour_result, {
    text_colour: text, background_colour: background, size_label: size, ...r,
  });
  return r;
}

// R8: type roles (example values). lh is the line height in hundredths.
export const TYPE_ROLES = {
  Headline: { font: 'Newsreader 400', case: 'Sentence case', lh: 110, min: 28 },
  'Headline emphasis': { font: 'Newsreader italic 400', use: 'One phrase per headline', lh: 110, min: 28 },
  Subheading: { font: 'Inter 600', lh: 130, min: 20 },
  Body: { font: 'Inter 400', case: 'Sentence case', lh: 160, min: 16 },
  Label: { font: 'Inter 600', case: 'Uppercase, letter spacing 0.08 em', lh: 140, min: 12 },
};

// R9.
export function type(role, pxInput) {
  const px = whole(pxInput, 1, 200);
  if (px === null) return { invalid: true, message: MSG.type_invalid };
  const t = TYPE_ROLES[role];
  const ok = px >= t.min;
  const r = {
    role, px, font: t.font, case: t.case || null, use: t.use || null,
    line_height: (t.lh / 100).toFixed(t.lh % 10 ? 2 : 1),
    line_height_px: Math.floor((px * t.lh + 50) / 100),
    minimum_px: t.min, ok,
    status: ok ? 'OK for screen' : 'Below the minimum of ' + t.min + ' px for this role',
  };
  r.message = fill(MSG.type_result, { ...r, type_px: px });
  return r;
}

// R10: templates (example rules).
export const LIMITS = { Flyer: 60, 'Business card': 30, 'Social post': 50 };
const OK = 'Allowed within limits', LOCKED = 'Locked';
export function template(name, edit) {
  const limit = LIMITS[name];
  let verdict = OK, rule;
  if (edit === EDITS[0]) {
    rule = 'Keep the main line' + (name === 'Business card' ? ' (the name line)' : '') + ' to ' + limit + ' characters or fewer.';
  } else if (edit === EDITS[1]) {
    if (name === 'Business card') { verdict = 'Not in this template'; rule = 'A business card has no photo area.'; }
    else rule = 'One photo, cropped to the frame the template gives you.';
  } else if (edit === EDITS[2]) {
    rule = 'Use one of the five palette colours, then run the colour check for the text on top.';
  } else if (edit === EDITS[3]) {
    verdict = LOCKED; rule = 'Templates use Newsreader and Inter only. Ask for a change in a brief.';
  } else {
    verdict = LOCKED; rule = 'The template fixes the logo version, size and clear space. Ask for a change in a brief.';
  }
  const r = { template: name, edit, verdict, rule, limit_characters: limit };
  r.message = fill(MSG.template_result, r);
  return r;
}

// R11: sign-off. Order of ticking does not matter; missing items follow the list order.
export function signoff(received) {
  const got = new Set(received || []);
  const missing = ITEMS.filter((i) => !got.has(i.id)).map((i) => i.short);
  const ready = missing.length === 0;
  return {
    ready, missing, count_missing: missing.length,
    message: ready ? MSG.signoff_ready : fill(MSG.signoff_missing, { n: missing.length, names: missing.join('; ') }),
  };
}
