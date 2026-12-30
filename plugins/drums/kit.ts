import type { BlockCtx, PlainValue, SlotDefinition, Value } from '@rbs/plugin-api';
import type { SynthName } from '../sound/services';
import type { DrumKeys, DrumKind, KitPlace } from './services';

/** One sound of the kit: its id, saved in projects, how loud volume 50 plays it, out of 100, its kind of drum if it is of one, and how sheet music and MIDI files write it. */
export type KitSound = {
  id: string;
  defaultVolume?: number;
  kind?: DrumKind;
  place?: KitPlace;
  midi?: DrumKeys;
};

/** A noise for `play-noise`: a sound the `sound` service's synths make, not a recording. */
type Noise = KitSound & { synth: SynthName };

// The drums and effects, each played from its recording in samples/; without a default volume, 50 plays at
// 50. Places follow the Percussive Arts Society's drum key, as Gould's "Behind Bars" gives it.
export const DRUMS: readonly KitSound[] = [
  {
    id: 'kick',
    defaultVolume: 100,
    kind: 'kick',
    place: { step: 'F', octave: 4, head: 'normal', lilypondName: 'bassdrum', reads: 'any-head' },
    midi: { writes: 36, reads: [36] },
  },
  {
    id: 'heavy-kick',
    defaultVolume: 100,
    kind: 'kick',
    place: { step: 'F', octave: 4, head: 'normal', lilypondName: 'acousticbassdrum' },
    midi: { writes: 35, reads: [] },
  },
  {
    id: 'snare',
    kind: 'snare',
    place: { step: 'C', octave: 5, head: 'normal', lilypondName: 'snare', reads: 'any-head' },
    midi: { writes: 38, reads: [38, 37] },
  },
  {
    id: 'hard-snare',
    defaultVolume: 100,
    kind: 'snare',
    place: { step: 'C', octave: 5, head: 'normal', lilypondName: 'electricsnare' },
    midi: { writes: 40, reads: [40] },
  },
  {
    id: 'soft-snare',
    defaultVolume: 100,
    kind: 'snare',
    place: { step: 'C', octave: 5, head: 'normal', lilypondName: 'acousticsnare' },
    midi: { writes: 38, reads: [] },
  },
  {
    id: 'snare-roll',
    defaultVolume: 100,
    kind: 'snare',
    place: { step: 'C', octave: 5, head: 'normal', lilypondName: 'acousticsnare' },
    midi: { writes: 38, reads: [] },
  },
  {
    id: 'tom',
    defaultVolume: 100,
    kind: 'tom',
    place: { step: 'D', octave: 5, head: 'normal', lilypondName: 'lowmidtom', reads: 'any-head' },
    midi: { writes: 41, reads: [65, 66] },
  },
  // ABC has no heads, so there the high tom reads back as the cowbell, which shares its space.
  {
    id: 'high-tom',
    defaultVolume: 100,
    kind: 'tom',
    place: {
      step: 'E',
      octave: 5,
      head: 'normal',
      lilypondName: 'hightom',
      reads: 'own-head',
      isOnKitStaffOnly: true,
    },
    midi: { writes: 50, reads: [50] },
  },
  {
    id: 'mid-tom',
    defaultVolume: 100,
    kind: 'tom',
    place: { step: 'D', octave: 5, head: 'normal', lilypondName: 'lowmidtom' },
    midi: { writes: 47, reads: [47, 48] },
  },
  {
    id: 'low-tom',
    defaultVolume: 100,
    kind: 'tom',
    place: {
      step: 'B',
      octave: 4,
      head: 'normal',
      lilypondName: 'lowtom',
      reads: 'any-head',
      isOnKitStaffOnly: true,
    },
    midi: { writes: 45, reads: [45] },
  },
  {
    id: 'floor-tom',
    defaultVolume: 100,
    kind: 'tom',
    place: { step: 'A', octave: 4, head: 'normal', lilypondName: 'lowfloortom', reads: 'any-head' },
    midi: { writes: 43, reads: [43, 41] },
  },
  {
    id: 'bass-drum',
    defaultVolume: 100,
    kind: 'kick',
    place: { step: 'F', octave: 4, head: 'normal', lilypondName: 'acousticbassdrum' },
    midi: { writes: 35, reads: [35, 86, 87] },
  },
  { id: 'cup-drum', defaultVolume: 100, midi: { writes: 60, reads: [60, 61] } },
  { id: 'darbuka-drum', defaultVolume: 100, midi: { writes: 62, reads: [62, 63, 64, 78, 79] } },
  { id: 'taiko', defaultVolume: 90, midi: { writes: 41, reads: [] } },
];

export const BELLS: readonly KitSound[] = [
  {
    id: 'hi-hat',
    defaultVolume: 100,
    kind: 'hi-hat',
    place: { step: 'G', octave: 5, head: 'x', lilypondName: 'hihat', reads: 'any-head' },
    midi: { writes: 42, reads: [42, 70] },
  },
  {
    id: 'closed-hi-hat',
    defaultVolume: 100,
    kind: 'hi-hat',
    place: { step: 'G', octave: 5, head: 'x', lilypondName: 'closedhihat' },
    midi: { writes: 42, reads: [] },
  },
  {
    id: 'open-hi-hat',
    defaultVolume: 90,
    kind: 'hi-hat',
    place: { step: 'G', octave: 5, head: 'x', lilypondName: 'openhihat' },
    midi: { writes: 46, reads: [46] },
  },
  {
    id: 'pedal-hi-hat',
    defaultVolume: 90,
    kind: 'hi-hat',
    place: {
      step: 'D',
      octave: 4,
      head: 'x',
      lilypondName: 'pedalhihat',
      reads: 'any-head',
      isOnKitStaffOnly: true,
    },
    midi: { writes: 44, reads: [44] },
  },
  {
    id: 'ride-bell',
    defaultVolume: 100,
    kind: 'bell',
    place: { step: 'F', octave: 5, head: 'diamond', lilypondName: 'ridebell', reads: 'any-head' },
    midi: { writes: 53, reads: [53, 34, 51, 59] },
  },
  {
    id: 'cow-bell',
    defaultVolume: 100,
    kind: 'bell',
    place: { step: 'E', octave: 5, head: 'triangle', lilypondName: 'cowbell', reads: 'any-head' },
    midi: { writes: 56, reads: [56, 67, 68] },
  },
  {
    id: 'high-cow-bell',
    defaultVolume: 100,
    kind: 'bell',
    place: { step: 'E', octave: 5, head: 'triangle', lilypondName: 'cowbell' },
    midi: { writes: 56, reads: [] },
  },
  { id: 'triangle-bell', defaultVolume: 60, kind: 'bell', midi: { writes: 81, reads: [81, 80] } },
  {
    id: 'finger-cymbals',
    defaultVolume: 70,
    kind: 'bell',
    midi: { writes: 69, reads: [69, 54, 83] },
  },
  { id: 'chime', defaultVolume: 90, kind: 'bell', midi: { writes: 84, reads: [84, 71, 72, 82] } },
  { id: 'gong', defaultVolume: 70, kind: 'bell', midi: { writes: 52, reads: [] } },
];

export const EFFECTS: readonly KitSound[] = [
  { id: 'clang', defaultVolume: 70, midi: { writes: 55, reads: [] } },
  {
    id: 'crash',
    defaultVolume: 90,
    kind: 'bell',
    place: { step: 'A', octave: 5, head: 'x', lilypondName: 'crashcymbal', reads: 'any-head' },
    midi: { writes: 49, reads: [49, 52, 57] },
  },
  { id: 'bottle' },
  {
    id: 'clap',
    defaultVolume: 90,
    kind: 'clap',
    place: { step: 'C', octave: 5, head: 'x', lilypondName: 'handclap', reads: 'own-head' },
    midi: { writes: 39, reads: [39, 27, 31, 32, 33, 85] },
  },
  {
    id: 'slap',
    defaultVolume: 60,
    midi: { writes: 28, reads: [28, 29, 30, 58, 73, 74, 75, 76, 77] },
  },
  {
    id: 'splash',
    place: {
      step: 'B',
      octave: 5,
      head: 'diamond',
      lilypondName: 'splashcymbal',
      reads: 'any-head',
    },
    midi: { writes: 55, reads: [55] },
  },
  { id: 'bubbles' },
  { id: 'raindrop', midi: { writes: 88, reads: [88] } },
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
