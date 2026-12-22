import { isIntroSeen } from '@rbs/app';
import type { PlainValue } from '@rbs/plugin-api';
import { readPresetChoice } from '../presets/preset-choice';

/** The start screen to show over the window now: the intro, then the picker, each only once; then none. */
type StartScreen = 'intro' | 'picker' | 'none';

/** Which start screen shows, from the user's stored values. Home is the window's own and comes on later visits. */
export function findStartScreen(values: Readonly<Record<string, PlainValue>>): StartScreen {
  if (!isIntroSeen(values)) return 'intro';
  if (readPresetChoice(values).presetId === undefined) return 'picker';
  return 'none';
}

/** Whether a visit starts at Home. An address that names something, like a shared link's `?id=rain-song`, goes
 * straight to the window. */
export function startsAtHome(
  values: Readonly<Record<string, PlainValue>>,
  addressSearch: string,
): boolean {
  if (findStartScreen(values) !== 'none') return false;
  const named = [...new URLSearchParams(addressSearch).values()];
  return named.every((value) => value === '');
}
