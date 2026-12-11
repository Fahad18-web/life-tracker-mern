// The day's score. The formula is the server's (Entry model) and has not
// changed: good% minus half of bad%, rounded. Only the habits the day tracks
// count; with no selection every built-in habit counts, as it always did.

/**
 * @param {{good:Object, bad:Object, customHabits:Array, customStates:Object,
 *          tracked?: {good:string[], bad:string[]}|null}} input
 */
export function calcDayScore({ good, bad, customHabits, customStates, tracked = null }) {
  const goodKeys = Object.keys(good).filter((k) => !tracked || tracked.good.includes(k));
  const badKeys = Object.keys(bad).filter((k) => !tracked || tracked.bad.includes(k));

  const goodDone = goodKeys.filter((k) => good[k]).length;
  const badDone = badKeys.filter((k) => bad[k]).length;

  const customGood = customHabits.filter((h) => h.type === 'good');
  const customBad = customHabits.filter((h) => h.type === 'bad');
  const customGoodDone = customGood.filter((h) => customStates[h._id]).length;
  const customBadDone = customBad.filter((h) => customStates[h._id]).length;

  const totalGood = goodKeys.length + customGood.length;
  const totalBad = badKeys.length + customBad.length;

  const gs = totalGood > 0 ? ((goodDone + customGoodDone) / totalGood) * 100 : 0;
  const bs = totalBad > 0 ? ((badDone + customBadDone) / totalBad) * 100 : 0;

  return Math.round(gs - bs * 0.5);
}