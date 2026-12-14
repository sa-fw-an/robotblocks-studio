import type { BlockCtx, PlainValue, SlotDefinition, Value } from '@rbs/plugin-api';
import type { SynthName } from '../sound/services';

/** One sound of the kit: its id, saved in projects, and how loud volume 50 plays it, out of 100. */
export type KitSound = { id: string; defaultVolume?: number };

/** A noise for `play-noise`: a sound the `sound` service's synths make, not a recording. */
type Noise = KitSound & { synth: SynthName };

// The drums and effects, each played from its recording in samples/, with its default volume.
// Without one, volume 50 plays at 50.
export const DRUMS: readonly KitSound[] = [
  { id: 'kick', defaultVolume: 100 },
  { id: 'heavy-kick', defaultVolume: 100 },
  { id: 'snare' },
  { id: 'hard-snare', defaultVolume: 100 },
  { id: 'soft-snare', defaultVolume: 100 },
  { id: 'snare-roll', defaultVolume: 100 },
  { id: 'tom', defaultVolume: 100 },
  { id: 'high-tom', defaultVolume: 100 },
  { id: 'mid-tom', defaultVolume: 100 },
  { id: 'low-tom', defaultVolume: 100 },
  { id: 'floor-tom', defaultVolume: 100 },
  { id: 'bass-drum', defaultVolume: 100 },
  { id: 'cup-drum', defaultVolume: 100 },
  { id: 'darbuka-drum', defaultVolume: 100 },
  { id: 'taiko', defaultVolume: 90 },
];

export const BELLS: readonly KitSound[] = [
  { id: 'hi-hat', defaultVolume: 100 },
  { id: 'closed-hi-hat', defaultVolume: 100 },
  { id: 'open-hi-hat', defaultVolume: 90 },
  { id: 'pedal-hi-hat', defaultVolume: 90 },
  { id: 'ride-bell', defaultVolume: 100 },
  { id: 'cow-bell', defaultVolume: 100 },
  { id: 'high-cow-bell', defaultVolume: 100 },
  { id: 'triangle-bell', defaultVolume: 60 },
  { id: 'finger-cymbals', defaultVolume: 70 },
  { id: 'chime', defaultVolume: 90 },
  { id: 'gong', defaultVolume: 70 },
];

export const EFFECTS: readonly KitSound[] = [
  { id: 'clang', defaultVolume: 70 },
  { id: 'crash', defaultVolume: 90 },
  { id: 'bottle' },
  { id: 'clap', defaultVolume: 90 },
  { id: 'slap', defaultVolume: 60 },
  { id: 'splash' },
  { id: 'bubbles' },
  { id: 'raindrop' },
];

// The animal sounds are a family of their own.
export const ANIMALS: readonly KitSound[] = [
  { id: 'cat' },
  { id: 'cricket' },
  { id: 'dog' },
  { id: 'duck' },
];

/** A slot naming a drum of the kit, the kick to start with, as the drum blocks have it. */
export const DRUM_SLOT = {
  type: 'drums.drum',
  default: 'kick',
  pickerOptions: { list: 'drums' },
} satisfies SlotDefinition;

/** Every sound a `drums.drum` slot can name: drums, then bells, then sound effects, then animals. */
export const KIT: readonly KitSound[] = [...DRUMS, ...BELLS, ...EFFECTS, ...ANIMALS];

export const NOISES: readonly Noise[] = [
  { id: 'white-noise', synth: 'white-noise' },
  { id: 'pink-noise', synth: 'pink-noise' },
  { id: 'brown-noise', synth: 'brown-noise' },
];

/** The address of a kit sound's recording. The build copies it next to the app, with a hashed name. */
export function sampleUrl(sound: KitSound): string {
  return new URL(`./samples/${sound.id}.mp3`, import.meta.url).href;
}

/** The sound's full instrument name in the `sound` service, like `drums.kick`. */
export function instrumentName(sound: KitSound): string {
  return `drums.${sound.id}`;
}

// A name typed or joined by blocks, like ` Hi Hat`, still finds `hi-hat`.
function idOf(value: PlainValue): PlainValue {
  if (typeof value !== 'string') return value;
  return value.trim().toLowerCase().replaceAll(/\s+/g, '-');
}

/** Finds the sound a slot value names in `sounds`, or undefined when it names none. Case and spaces don't matter. */
export function findKitSound(
  value: PlainValue,
  sounds: readonly KitSound[] = KIT,
): KitSound | undefined {
  const id = idOf(value);
  return sounds.find((sound) => sound.id === id);
}

// A slot also takes a Value block, so a bad name can only be caught when the block runs.
/** The instrument name of the sound a block's slot names. Stops the thread kindly when it names none. */
export function findInstrument(ctx: BlockCtx, value: Value, sounds = KIT): string {
  const sound = findKitSound(value, sounds);
  if (sound === undefined) {
    const name = typeof value === 'string' ? value : JSON.stringify(value);
    ctx.fail('unknownDrum', { name });
  }
  return instrumentName(sound);
}
