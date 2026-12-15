import type { PluginApi } from '@rbs/plugin-api';

const MINUTE_MS = 60_000;
// Each step: how many minutes one of its units holds, and the unit's name for Intl.
const STEPS = [
  { minutes: 60 * 24 * 365, unit: 'year' },
  { minutes: 60 * 24 * 30, unit: 'month' },
  { minutes: 60 * 24, unit: 'day' },
  { minutes: 60, unit: 'hour' },
] as const;
const MINUTE_STEP = { minutes: 1, unit: 'minute' } as const;

/** "3 minutes ago" or "2 days ago" in the window's language, for an ISO time. '' when the time can't be read. */
export function sayWhen(api: PluginApi, isoTime: string, now = Date.now()): string {
  const then = Date.parse(isoTime);
  if (Number.isNaN(then)) return '';
  const minutes = Math.floor((now - then) / MINUTE_MS);
  if (minutes < 1) return api.text.find('time.justNow');
  const format = new Intl.RelativeTimeFormat(document.documentElement.lang || undefined, {
    numeric: 'auto',
  });
  const step = STEPS.find((each) => minutes >= each.minutes) ?? MINUTE_STEP;
  return format.format(-Math.floor(minutes / step.minutes), step.unit);
}
