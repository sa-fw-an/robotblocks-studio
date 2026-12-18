import { isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import type { Conversion } from './conversion';

/** Every sound our drums kit has, as `KIT` in plugins/drums/kit.ts lists them. A studio test keeps the two the same. */
export const KIT_SOUND_IDS: readonly string[] = [
  'kick',
  'heavy-kick',
  'snare',
  'hard-snare',
  'soft-snare',
  'snare-roll',
  'tom',
  'high-tom',
  'mid-tom',
  'low-tom',
  'floor-tom',
  'bass-drum',
  'cup-drum',
  'darbuka-drum',
  'taiko',
  'hi-hat',
  'closed-hi-hat',
  'open-hi-hat',
  'pedal-hi-hat',
  'ride-bell',
  'cow-bell',
  'high-cow-bell',
  'triangle-bell',
  'finger-cymbals',
  'chime',
  'gong',
  'clang',
  'crash',
  'bottle',
  'clap',
  'slap',
  'splash',
  'bubbles',
  'raindrop',
  'cat',
  'cricket',
  'dog',
  'duck',
];

// The old app played its kick drum for a drum name it didn't know, and for an empty one.
const OLD_DEFAULT_DRUM = 'kick';

// Our slots that name a sound of the kit, by `block slot`.
const DRUM_SLOTS: ReadonlySet<string> = new Set([
  'drums.play-drum drum',
  'drums.set-drum drum',
  'drums.set-drum-volume drum',
  'drums.map-pitch-to-drum drum',
  'drums.play-effect effect',
]);

/** A slot's value, with a fixed drum name our kit lacks turned into the kick drum. A plugged block is kept: its name is known only while running. */
export function withKnownDrum(
  conversion: Conversion,
  slotKey: string,
  value: PlainValue,
): PlainValue {
  if (!DRUM_SLOTS.has(slotKey) || isPlainObject(value)) return value;
  if (typeof value === 'string' && KIT_SOUND_IDS.includes(value)) return value;
  if (value !== '') {
    conversion.unknownDrums.add(typeof value === 'string' ? value : JSON.stringify(value));
  }
  return OLD_DEFAULT_DRUM;
}
