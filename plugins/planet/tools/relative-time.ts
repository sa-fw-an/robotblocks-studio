import { sayTimeAgo } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';

const MINUTE_MS = 60_000;

/** "3 minutes ago" or "2 days ago" in the window's language, for an ISO time. '' when the time can't be read. */
export function sayWhen(api: PluginApi, isoTime: string, now = Date.now()): string {
  const then = Date.parse(isoTime);
  if (Number.isNaN(then)) return '';
  const minutes = Math.floor((now - then) / MINUTE_MS);
  if (minutes < 1) return api.text.find('time.justNow');
  return sayTimeAgo(minutes, (key) => api.text.find(`time.${key}`));
}
