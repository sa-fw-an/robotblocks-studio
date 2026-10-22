import type { BlockCtx, PlainValue, Value } from '@rbs/plugin-api';
import type { SynthName } from '../sound/services';

/** One sound of the kit: its id, saved in projects, and the Tone.js synth that makes it (07 §9.1). */
export type KitSound = { id: string; synth: SynthName; hz: number };

// The kit is made by synths, not recordings: no sample files ship yet (11 §5.6).
// v3's animal sounds (cat, cricket, dog, duck) are left out: synths can't make them well.
export const DRUMS: readonly KitSound[] = [
  { id: 'kick', synth: 'membrane', hz: 50 },
  { id: 'snare', synth: 'noise', hz: 200 },
  { id: 'tom', synth: 'membrane', hz: 150 },
  { id: 'floor-tom', synth: 'membrane', hz: 90 },
  { id: 'bass-drum', synth: 'membrane', hz: 40 },
  { id: 'cup-drum', synth: 'membrane', hz: 400 },
  { id: 'darbuka-drum', synth: 'membrane', hz: 280 },
  { id: 'taiko', synth: 'membrane', hz: 70 },
];

export const BELLS: readonly KitSound[] = [
  { id: 'hi-hat', synth: 'metal', hz: 600 },
  { id: 'ride-bell', synth: 'metal', hz: 300 },
  { id: 'cow-bell', synth: 'metal', hz: 800 },
  { id: 'triangle-bell', synth: 'metal', hz: 1200 },
  { id: 'finger-cymbals', synth: 'metal', hz: 2000 },
  { id: 'chime', synth: 'fm', hz: 1050 },
  { id: 'gong', synth: 'metal', hz: 50 },
];

export const EFFECTS: readonly KitSound[] = [
  { id: 'clang', synth: 'metal', hz: 100 },
  { id: 'crash', synth: 'metal', hz: 200 },
  { id: 'bottle', synth: 'sine', hz: 700 },
  { id: 'clap', synth: 'noise', hz: 1000 },
  { id: 'slap', synth: 'am', hz: 220 },
  { id: 'splash', synth: 'metal', hz: 900 },
  { id: 'bubbles', synth: 'membrane', hz: 500 },
  { id: 'raindrop', synth: 'membrane', hz: 1000 },
];

/** Every sound a `drums.drum` slot can name: drums, then bells, then sound effects. */
export const KIT: readonly KitSound[] = [...DRUMS, ...BELLS, ...EFFECTS];

/** The sound's full instrument name in the `sound` service, like `drums.kick`. */
export function instrumentName(sound: KitSound): string {
  return `drums.${sound.id}`;
}

/** Finds the kit sound a slot value names, or undefined when it names none. */
export function findKitSound(value: PlainValue): KitSound | undefined {
  return KIT.find((sound) => sound.id === value);
}

// A drum slot also takes a Value block, so a bad name can only be caught when the block runs.
/** The instrument name of the kit sound a block's slot names. Stops the thread kindly when it names none. */
export function findInstrument(ctx: BlockCtx, value: Value): string {
  const sound = findKitSound(value);
  if (sound === undefined) {
    const name = typeof value === 'string' ? value : JSON.stringify(value);
    ctx.fail('unknownDrum', { name });
  }
  return instrumentName(sound);
}
