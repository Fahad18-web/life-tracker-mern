// Five daily prayers and the Ramadan fast.
// Prayers are optional: a day saved without them says nothing about them.
// "Daily Prayer" follows the five prayers once any one is logged as done.

export const PRAYERS = Object.freeze([
  { key: 'fajr', label: 'Fajr' },
  { key: 'dhuhr', label: 'Dhuhr' },
  { key: 'asr', label: 'Asr' },
  { key: 'maghrib', label: 'Maghrib' },
  { key: 'isha', label: 'Isha' }
]);

export const emptyPrayers = () => Object.fromEntries(PRAYERS.map(({ key }) => [key, false]));

export const allFivePrayed = (prayers) =>
  !!prayers && PRAYERS.every(({ key }) => prayers[key] === true);

export const anyPrayed = (prayers) =>
  !!prayers && PRAYERS.some(({ key }) => prayers[key] === true);

/** Prayers saved on an entry; `tracked` is false when the entry has none. */
export function prayersFromEntry(entry) {
  const saved = entry?.prayers;
  const tracked =
    !!saved && typeof saved === 'object' && PRAYERS.some(({ key }) => typeof saved[key] === 'boolean');
  const prayers = emptyPrayers();
  if (tracked) {
    for (const { key } of PRAYERS) prayers[key] = saved[key] === true;
  }
  return { prayers, tracked };
}

/** Flip one prayer and keep Daily Prayer in step with the five. */
export function togglePrayer(prayers, good, key) {
  if (!PRAYERS.some((p) => p.key === key)) return { prayers, good };
  const next = { ...prayers, [key]: !prayers[key] };
  return { prayers: next, good: { ...good, prayer: allFivePrayed(next) } };
}

/**
 * The Hijri date (Umm al-Qura calendar) for a calendar day, or null when the
 * browser cannot work it out. Moon sighting can differ by a day, so this only
 * ever suggests Ramadan mode; the user decides.
 */
export function getHijriInfo(date = new Date(), timeZone = 'Asia/Karachi') {
  try {
    const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
      timeZone, day: 'numeric', month: 'numeric', year: 'numeric'
    }).formatToParts(date);
    const pick = (type) => Number(parts.find((p) => p.type === type)?.value);
    const day = pick('day');
    const month = pick('month');
    const year = pick('year');
    if (![day, month, year].every(Number.isInteger)) return null;
    return { day, month, year, isRamadan: month === 9 };
  } catch {
    return null;
  }
}

export const shouldSuggestRamadan = (hijri, ramadanMode) =>
  !!hijri && hijri.isRamadan === true && ramadanMode !== true;

// ── Insights card ─────────────────────────────────────

const isCount = (v) => Number.isInteger(v) && v >= 0;
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/**
 * What to show.
 *   empty      - no day with prayers logged
 *   collecting - a few days logged, not enough for a rate yet
 *   ready      - enough days to show the picture
 */
export function describePrayerSummary(summary) {
  const tracked = isCount(summary?.trackedDays) ? summary.trackedDays : 0;
  const min = Number.isInteger(summary?.minTrackedDays) && summary.minTrackedDays > 0
    ? summary.minTrackedDays : 3;
  const windowDays = Number.isInteger(summary?.windowDays) && summary.windowDays > 0
    ? summary.windowDays : 30;

  const fasting = summary?.fasting;
  const fastLogged = isCount(fasting?.loggedDays) ? fasting.loggedDays : 0;
  const fastedDays = isCount(fasting?.fastedDays) && fasting.fastedDays <= fastLogged
    ? fasting.fastedDays : 0;
  const fastText = fastLogged > 0
    ? `Fasted ${fastedDays} of ${plural(fastLogged, 'logged day')}.`
    : null;

  if (tracked === 0) {
    return {
      status: 'empty',
      headline: 'Your five prayers will show here.',
      detail: 'Tick your prayers on the Log page. Days you do not tick them are not counted.',
      items: [],
      fastText
    };
  }

  if (summary?.ready !== true) {
    return {
      status: 'collecting',
      headline: 'Getting to know your prayer rhythm.',
      detail: `${tracked} of ${min} logged days so far.`,
      items: [],
      fastText
    };
  }

  const items = (Array.isArray(summary.prayers) ? summary.prayers : [])
    .map((row) => {
      const meta = PRAYERS.find((p) => p.key === row?.key);
      if (!meta || !isCount(row.prayed) || !isCount(row.tracked) || row.tracked === 0 || row.prayed > row.tracked) {
        return null;
      }
      return {
        key: meta.key,
        label: meta.label,
        prayed: row.prayed,
        tracked: row.tracked,
        percent: Math.round((row.prayed / row.tracked) * 100)
      };
    })
    .filter(Boolean);

  const full = isCount(summary.fullDays) ? summary.fullDays : 0;
  const rate = Number.isInteger(summary.rate) ? `${summary.rate}% of prayers. ` : '';

  return {
    status: 'ready',
    headline: 'Your five prayers',
    detail: `${rate}All five on ${plural(full, 'day')} of ${plural(tracked, 'logged day')}, last ${windowDays} days.`,
    items,
    fastText
  };
}