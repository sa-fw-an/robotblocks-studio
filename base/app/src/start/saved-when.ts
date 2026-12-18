import type { FindText } from '../find-text';
import { fillWords } from '../window/language-files';

const MILLISECONDS_PER_MINUTE = 60_000;

// From the biggest unit down: how many minutes one of it holds, and its name for Intl.
const UNITS = [
  { minutes: 525_600, name: 'year' },
  { minutes: 43_200, name: 'month' },
  { minutes: 1440, name: 'day' },
  { minutes: 60, name: 'hour' },
  { minutes: 1, name: 'minute' },
] as const;

/** "Saved 3 minutes ago" or "Saved yesterday", in the window's language, for an ISO time. '' when the time can't be read. */
export function sayWhenSaved(isoTime: string, findText: FindText, now = Date.now()): string {
  const savedAt = Date.parse(isoTime);
  if (Number.isNaN(savedAt)) return '';
  const minutes = Math.floor((now - savedAt) / MILLISECONDS_PER_MINUTE);
  const unit = UNITS.find((each) => minutes >= each.minutes);
  if (unit === undefined) return findText('window.start.savedJustNow');
  const format = new Intl.RelativeTimeFormat(document.documentElement.lang || undefined, {
    numeric: 'auto',
  });
  const when = format.format(-Math.floor(minutes / unit.minutes), unit.name);
  return fillWords(findText('window.start.savedWhen'), { when });
}
