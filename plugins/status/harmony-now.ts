import { isList, isPlainObject } from '@rbs/plugin-api';
import type { PlainValue, PluginApi, ThreadStatus } from '@rbs/plugin-api';
import type { MusicKeyService, MusicModesService, MusicPitchesService } from '../music/services';
import { pitchClass } from './chords';
import { isMinorMode } from './roman-numerals';
import type { HarmonyKey } from './roman-numerals';
import type { Voice } from './voice-leading';

/** The music services the Harmony row reads the sounding pitches and the key with. */
export type HarmonyServices = {
  pitches: MusicPitchesService;
  key: MusicKeyService;
  modes: MusicModesService;
};

const SEMITONES_PER_OCTAVE = 12;
const TONIC_OCTAVE = 4;

/** The music services, or undefined when the music plugin is off. */
export function findHarmonyServices(api: PluginApi): HarmonyServices | undefined {
  const pitches = api.services.find<MusicPitchesService>('music.pitches');
  const key = api.services.find<MusicKeyService>('music.key');
  const modes = api.services.find<MusicModesService>('music.modes');
  if (pitches === undefined || key === undefined || modes === undefined) return undefined;
  return { pitches, key, modes };
}

// The field comes from another plugin, so each hertz is checked before it is used.
function hertzList(field: PlainValue | undefined): number[] {
  if (!isList(field)) return [];
  return field.filter((hertz): hertz is number => typeof hertz === 'number' && hertz > 0);
}

/** Every pitch any thread sounds now, as a voice named by its thread and its place in that thread's note. */
export function listVoices(
  threads: readonly ThreadStatus[],
  pitches: MusicPitchesService,
): Voice[] {
  // Rounding to the nearest semitone names a pitch in any temperament by its nearest equal-tempered one.
  const hertzOfC0 = pitches.hertzOfSemitones(0);
  return threads.flatMap((thread) =>
    hertzList(thread.fields['music.soundingHertz']).map((hertz, index) => ({
      voice: `${thread.id}.${index}`,
      semitones: Math.round(SEMITONES_PER_OCTAVE * Math.log2(hertz / hertzOfC0)),
    })),
  );
}

// A thread's key from `set-key`, like `{ tonic: 'D', mode: 'dorian' }`; null when it follows the key settings.
function keyOfThread(
  field: PlainValue | undefined,
  services: HarmonyServices,
): HarmonyKey | undefined {
  if (!isPlainObject(field)) return undefined;
  const { tonic, mode } = field;
  if (typeof tonic !== 'string' || typeof mode !== 'string') return undefined;
  const tonicSemitones = services.pitches.semitonesOf({ name: tonic, octave: TONIC_OCTAVE });
  if (tonicSemitones === undefined) return undefined;
  const modeSemitones = services.modes.listModes().find(({ name }) => name === mode)?.semitones;
  return { tonic: tonicSemitones, isMinor: isMinorMode(modeSemitones ?? []) };
}

// Twelve notes up from the tonic reach its octave in every mode, so they hold each of the mode's notes.
function keyOfProject(services: HarmonyServices): HarmonyKey {
  const notes = services.key.scaleNotes(SEMITONES_PER_OCTAVE);
  const semitones = notes.flatMap((note) => services.pitches.semitonesOf(note) ?? []);
  const tonic = semitones[0] ?? 0;
  return { tonic, isMinor: isMinorMode(semitones.map((note) => pitchClass(note - tonic))) };
}

/** The key the harmony is heard in: the first thread's key, else the project's key settings. */
export function keyNow(threads: readonly ThreadStatus[], services: HarmonyServices): HarmonyKey {
  return keyOfThread(threads[0]?.fields['music.key'], services) ?? keyOfProject(services);
}
