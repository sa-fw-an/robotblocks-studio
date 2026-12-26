import { isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import type { PlaySettings } from './player';

/** The speeds to choose from, where 1 is as written. */
export const SPEEDS = [0.5, 0.75, 1];

/** Reads the choices kept in this browser. Anything missing or broken is as at the first visit: normal speed, the own part heard softly, no waiting. */
export function readSettings(saved: PlainValue | undefined): PlaySettings {
  const { speed, isPartHeard, isWaitMode } = isPlainObject(saved) ? saved : {};
  return {
    speed: typeof speed === 'number' && SPEEDS.includes(speed) ? speed : 1,
    isPartHeard: isPartHeard !== false,
    isWaitMode: isWaitMode === true,
  };
}
