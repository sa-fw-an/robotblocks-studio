import type { WrittenDrum } from '../drums/services';
import { DRUM_PREFIX } from './general-midi';

// A place the drum key doesn't use plays the kick, as an unknown General MIDI drum key does.
const DEFAULT_DRUM = 'drums.kick';

/** The kit sound at this place on a drum staff with this head, of the drums plugin's `drums`. An empty
 * head, or one no sound has there, reads as the sound there that reads any head. */
export function drumOnStaff(
  drums: readonly WrittenDrum[],
  { step, octave, head }: { step: string; octave: number; head: string },
  isOneLineStaff: boolean,
): string {
  const atPlace = drums.filter(({ place }) => {
    if (place?.step !== step || place.octave !== octave || place.reads === undefined) return false;
    return !isOneLineStaff || place.isOnKitStaffOnly !== true;
  });
  const found =
    atPlace.find(({ place }) => place?.head === head) ??
    atPlace.find(({ place }) => place?.reads === 'any-head');
  return (found?.instrument ?? DEFAULT_DRUM).slice(DRUM_PREFIX.length);
}
