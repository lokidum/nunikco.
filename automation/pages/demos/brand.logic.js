// Brand worked example, simple pattern: pick what the team is making and what they want
// to change; see what the brand kit says and what is left for the owner to do.
// Pure functions only. Follows rule R10 (templates) of content/brand.workflow.json, with
// steps 2 to 6 of its process. Every limit here is an example value a business sets.

// The two questions. Values are what the logic uses; labels are what the buttons say.
export const TEMPLATES = [
  { value: 'Flyer', label: 'Flyer', name: 'flyer' },
  { value: 'Business card', label: 'Business card', name: 'business card' },
  { value: 'Social post', label: 'Social post', name: 'social post' },
];
export const EDITS = [
  { value: 'Change the wording', label: 'Wording' },
  { value: 'Swap the photo', label: 'Photo' },
  { value: 'Change the background colour', label: 'Background' },
  { value: 'Change the font', label: 'Font' },
];
export const DEFAULTS = { template: 'Flyer', edit: 'Change the wording' };

// R10: character limit for the main line, example values.
export const LIMITS = { Flyer: 60, 'Business card': 30, 'Social post': 50 };

// R10 verdicts, word for word from the spec.
export const ALLOWED = 'Allowed within limits';
export const LOCKED = 'Locked';
export const NOT_HERE = 'Not in this template';

// Message template_result, word for word from the spec.
export const MESSAGE = '{edit} on a {template}: {verdict}. {rule}';

export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m));

const APPROVE = 'Approve it before it goes out.';
const BRIEF = 'Send your designer a short brief if you really need it.';

/** R10: the verdict and the rule for one template and one change. */
export function verdict(template, edit) {
  const t = TEMPLATES.find((x) => x.value == template);
  if (edit == 'Change the wording') {
    return { verdict: ALLOWED, rule: 'Keep the main line to ' + LIMITS[template] + ' characters or fewer.' };
  }
  if (edit == 'Swap the photo') {
    return template == 'Business card'
      ? { verdict: NOT_HERE, rule: 'The ' + t.name + ' has no photo area.' }
      : { verdict: ALLOWED, rule: 'One photo, cropped to the frame the template gives you.' };
  }
  if (edit == 'Change the background colour') {
    return { verdict: ALLOWED, rule: 'Use one of the five palette colours, then run the colour check for the text on top.' };
  }
  return { verdict: LOCKED, rule: 'Templates use Newsreader and Inter only. Ask for a change in a brief.' };
}

/**
 * The whole result for one choice of inputs (the DEFAULTS shape), as plain sentences.
 * Each key except `say` fills the element with the same data-dm-out name in the demo.
 */
export function result(input) {
  const template = TEMPLATES.some((x) => x.value == input.template) ? input.template : DEFAULTS.template;
  const edit = EDITS.some((x) => x.value == input.edit) ? input.edit : DEFAULTS.edit;
  const name = TEMPLATES.find((x) => x.value == template).name;
  const v = verdict(template, edit);
  const r = {
    name,
    rule: fill(MESSAGE, { edit, template: name, verdict: v.verdict, rule: v.rule }),
  };
  if (edit == 'Change the wording') {
    const n = LIMITS[template];
    r.outcome = 'Yes, up to ' + n + ' characters';
    r.detail = 'They write the main line in ' + n + ' characters or fewer. If it runs long, they shorten it instead of shrinking the type.';
    r.office = APPROVE;
  } else if (edit == 'Swap the photo' && v.verdict == NOT_HERE) {
    r.outcome = 'No, cards have no photo';
    r.detail = 'There is nothing to swap, so nobody squeezes a photo in. If you want one, the designer adds it to the kit.';
    r.office = BRIEF;
  } else if (edit == 'Swap the photo') {
    r.outcome = 'Yes, one photo';
    r.detail = 'They drop one photo into the frame and crop it to fit. Nothing else on the ' + name + ' moves.';
    r.office = APPROVE;
  } else if (edit == 'Change the background colour') {
    r.outcome = 'Yes, from your five colours';
    r.detail = 'They pick one of your five brand colours and check the text is still easy to read. If it is not, they change the colour.';
    r.office = APPROVE;
  } else {
    r.outcome = 'No, the font is locked';
    r.detail = 'Every template uses the same two fonts, so the ' + name + ' still looks like you. Nobody works around it.';
    r.office = BRIEF;
  }
  r.say = r.outcome + '. You have to do: ' + r.office;
  return r;
}
