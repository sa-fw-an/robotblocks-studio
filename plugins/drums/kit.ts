import type { BlockCtx, PlainValue, Value } from '@rbs/plugin-api';
import type { SynthName } from '../sound/services';

/** One sound of the kit: its id, saved in projects, and the Tone.js synth that makes it (07 §9.1). */
export type KitSound = { id: string; synth: SynthName; hz: number };

// The basic kit is made by synths, not recordings: no sample files ship yet (11 §5.6).
export const DRUMS: readonly KitSound[] = [
  { id: 'kick', synth: 'membrane', hz: 50 },
  { id: 'snare', synth: 'noise', hz: 200 },
  { id: 'tom', synth: 'membrane', hz: 150 },
  { id: 'floor-tom', synth: 'membrane', hz: 90 },
  { id: 'hi-hat', synth: 'metal', hz: 600 },
  { id: 'ride-bell', synth: 'metal', hz: 300 },
  { id: 'cow-bell', synth: 'metal', hz: 800 },
];

export const EFFECTS: readonly KitSound[] = [
  { id: 'clang', synth: 'metal', hz: 100 },
  { id: 'bubbles', synth: 'membrane', hz: 500 },
  { id: 'raindrop', synth: 'membrane', hz: 1000 },
];

/** Every sound of the kit, drums first, then effects. */
export const KIT: readonly KitSound[] = [...DRUMS, ...EFFECTS];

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
