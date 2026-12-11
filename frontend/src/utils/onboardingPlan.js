// Pure rules for the onboarding flow (no React, no network), so they can be tested.

import { GOOD_HABITS, BAD_HABITS, normalizeHabitName } from './habitCatalog.js';

// The server allows 10 custom habits in total; onboarding only seeds a few.
export const MAX_ONBOARDING_CUSTOM = 5;

/** A habit label compared without case or spacing differences. */
const same = (a, b) => a.toLowerCase() === b.toLowerCase();

/**
 * Queue a custom habit to be created when setup finishes.
 * Returns { drafts } on success or { error } with a message to show.
 */
export function addCustomDraft(drafts, rawName, type) {
  const name = normalizeHabitName(rawName);
  if (!name) return { error: 'Type a habit name first.' };
  if (type !== 'good' && type !== 'bad') return { error: 'Choose good or bad.' };
  if (drafts.length >= MAX_ONBOARDING_CUSTOM) {
    return { error: `You can add up to ${MAX_ONBOARDING_CUSTOM} now. More can be added later.` };
  }
  const taken = [...drafts.map((d) => d.name), ...GOOD_HABITS.map((h) => h.label), ...BAD_HABITS.map((h) => h.label)];
  if (taken.some((t) => same(t, name))) return { error: 'That habit is already in the list.' };
  return { drafts: [...drafts, { name, type, emoji: type === 'good' ? '✨' : '⚠️' }] };
}

export const removeCustomDraft = (drafts, name) => drafts.filter((d) => d.name !== name);

/** At least one good habit (built-in or custom) is needed, or there is nothing to score. */
export function canContinueFromHabits({ goodChosen, customDrafts }) {
  return goodChosen.length + customDrafts.filter((d) => d.type === 'good').length > 0;
}

/** The replacement-pair choices: only built-in habits the user picked. */
export function pairOptions({ goodChosen, badChosen }) {
  return {
    bad: BAD_HABITS.filter((h) => badChosen.includes(h.key)),
    good: GOOD_HABITS.filter((h) => goodChosen.includes(h.key))
  };
}

/** The pair can be offered only when both sides have at least one habit. */
export const canOfferPair = (options) => options.bad.length > 0 && options.good.length > 0;

/** Keep a pair selection valid after the choices changed (first option, or '' if none). */
export const keepOrFirst = (current, options) =>
  options.some((o) => o.key === current) ? current : options[0]?.key || '';