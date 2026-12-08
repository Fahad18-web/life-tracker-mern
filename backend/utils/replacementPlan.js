'use strict';

/**
 * If-then plan for a replacement pair: "If <cue>, then I will <action>."
 *
 * Both parts are short plain text written by the user. Anything else (objects,
 * arrays, numbers) is rejected so a request body can never smuggle a query
 * operator into the database. Over-long text is rejected, not silently cut,
 * so the user sees what was kept.
 */

const AppError = require('./AppError');

const PLAN_MAX_LENGTH = 120;

// ASCII control characters (including tabs and newlines) never belong here.
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u001F\u007F]/g;

const EMPTY_PLAN = Object.freeze({ cue: '', action: '' });

function cleanPart(value, label) {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') {
    throw new AppError(`${label} must be text.`, 400);
  }

  const text = value.replace(CONTROL_CHARS, ' ').replace(/\s+/g, ' ').trim();

  if (text.length > PLAN_MAX_LENGTH) {
    throw new AppError(`${label} must be ${PLAN_MAX_LENGTH} characters or fewer.`, 400);
  }

  return text;
}

/**
 * Validate a plan from user input and return its canonical form.
 * Empty cue and empty action together mean "no plan".
 */
function normalizePlan(input) {
  if (input === undefined || input === null) return { ...EMPTY_PLAN };

  if (typeof input !== 'object' || Array.isArray(input)) {
    throw new AppError('Plan must be an object.', 400);
  }

  const cue = cleanPart(input.cue, 'The "If" part');
  const action = cleanPart(input.action, 'The "then" part');

  if (action && !cue) {
    throw new AppError('Add the situation for your plan (the "If" part).', 400);
  }

  return { cue, action };
}

/**
 * Read a stored plan for display. Never throws: a missing or damaged value
 * simply shows as "no plan".
 */
function readPlan(stored) {
  const cue = typeof stored?.cue === 'string' ? stored.cue : '';
  const action = typeof stored?.action === 'string' ? stored.action : '';
  return cue ? { cue, action } : { ...EMPTY_PLAN };
}

module.exports = { normalizePlan, readPlan, PLAN_MAX_LENGTH, EMPTY_PLAN };