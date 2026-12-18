import type { PlainValue } from '@rbs/plugin-api';

/** The user setting that is true once this user has seen the intro. */
export const INTRO_SEEN_KEY = 'app.introSeen';

/** Whether this user has seen the intro, read from their stored values. */
export function isIntroSeen(values: Readonly<Record<string, PlainValue>>): boolean {
  return values[INTRO_SEEN_KEY] === true;
}
