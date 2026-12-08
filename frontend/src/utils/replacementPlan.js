// If-then plans for replacement pairs: "If <cue>, then I will <action>."
// The server stores the two short texts; this builds the sentence and checks
// the form before anything is sent.

export const PLAN_MAX_LENGTH = 120;

// Starting points for the "If" box, for the built-in hard habits only.
// A suggestion fills the box; the user can edit it freely.
export const SUGGESTED_CUES = Object.freeze({
  social: ['I pick up my phone out of boredom', 'I finish a task and want a break'],
  procrastination: ['I sit down and feel like putting it off', 'I notice I am avoiding a task'],
  junk: ['I feel hungry in the evening', 'I walk past the snack shelf'],
  late: ['It is 11 pm and I am still on my phone', 'I am in bed but not sleepy'],
  fajr: ['My alarm rings for Fajr', 'I feel tempted to sleep through Fajr']
});

const text = (value) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '');
// Common sentence-opening words that read oddly capitalised after "If".
// Names and other words (Fajr, Isha, WiFi, I) are left exactly as typed.
const LOWER_AFTER_IF = new Set([
  'it', 'its', 'my', 'the', 'there', 'this', 'that', 'after', 'before', 'while',
  'we', 'they', 'he', 'she', 'you', 'your', 'our'
]);
const softenStart = (value) => {
  const first = value.split(' ')[0];
  return LOWER_AFTER_IF.has(first.toLowerCase()) && /^[A-Z][a-z]*$/.test(first)
    ? value.charAt(0).toLowerCase() + value.slice(1)
    : value;
};
const stripEnd = (value) => value.replace(/[\s.,;:!?]+$/, '');

export function getSuggestedCues(badHabitKey) {
  return Object.prototype.hasOwnProperty.call(SUGGESTED_CUES, badHabitKey)
    ? SUGGESTED_CUES[badHabitKey]
    : [];
}

/** The plan to send: both parts tidied. Empty parts stay empty strings. */
export function cleanPlanInput(draft) {
  return { cue: text(draft?.cue), action: text(draft?.action) };
}

/** '' when the plan can be saved, otherwise a message for the user. */
export function validatePlan(draft) {
  const { cue, action } = cleanPlanInput(draft);

  if (cue.length > PLAN_MAX_LENGTH) {
    return `The "If" part must be ${PLAN_MAX_LENGTH} characters or fewer.`;
  }
  if (action.length > PLAN_MAX_LENGTH) {
    return `The "then" part must be ${PLAN_MAX_LENGTH} characters or fewer.`;
  }
  if (action && !cue) {
    return 'Add the situation first (the "If" part).';
  }
  return '';
}

/**
 * The sentence to show for a pair, or null when it has no plan.
 * An empty action falls back to the replacement habit's name, so a plan with
 * only a situation still reads as a full sentence.
 */
export function describePlan(pair) {
  const cue = softenStart(stripEnd(text(pair?.plan?.cue).replace(/^(if|when)\s+/i, '')));
  if (!cue) return null;

  const own = stripEnd(text(pair?.plan?.action).replace(/^i will\s+/i, ''));
  const action = own || text(pair?.goodHabitLabel);
  if (!action) return null;

  return {
    sentence: `If ${cue}, then I will ${action}.`,
    usesHabitName: own === ''
  };
}

/** True when the draft differs from what is saved (for enabling "Save"). */
export function planChanged(pair, draft) {
  const saved = cleanPlanInput(pair?.plan);
  const next = cleanPlanInput(draft);
  return saved.cue !== next.cue || saved.action !== next.action;
}