// From the biggest unit down: how many minutes one of it holds, its name for Intl and its text key.
const UNITS = [
  { minutes: 525_600, name: 'year', key: 'years' },
  { minutes: 43_200, name: 'month', key: 'months' },
  { minutes: 1440, name: 'day', key: 'days' },
  { minutes: 60, name: 'hour', key: 'hours' },
  { minutes: 1, name: 'minute', key: 'minutes' },
] as const;

// Browsers write kana with kanji, and Chrome has no words for Azerbaijani.
const LANGUAGES_IN_OWN_WORDS = ['ja-kana', 'az'];

/** "3 minutes ago" or "yesterday" in the window's language, for one minute or more. For the languages a browser can't write, `findOwnWords` gives the text for a key like `minutes`, with `{count}` in it. */
export function sayTimeAgo(minutes: number, findOwnWords: (key: string) => string): string {
  const language = document.documentElement.lang;
  const unit = UNITS.find((each) => minutes >= each.minutes) ?? UNITS[4];
  const count = Math.floor(minutes / unit.minutes);
  if (LANGUAGES_IN_OWN_WORDS.includes(language)) {
    const isYesterday = unit.name === 'day' && count === 1;
    return findOwnWords(isYesterday ? 'yesterday' : unit.key).replace('{count}', String(count));
  }
  const format = new Intl.RelativeTimeFormat(language || undefined, { numeric: 'auto' });
  return format.format(-count, unit.name);
}
