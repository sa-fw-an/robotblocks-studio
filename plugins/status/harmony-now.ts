import { isList, isPlainObject } from '@rbs/plugin-api';
import type { PlainValue, PluginApi, ThreadStatus } from '@rbs/plugin-api';
import type {
  MusicKeyService,
  MusicModesService,
  MusicPitchesService,
  MusicWordsService,
} from '../music/services';
import { letterOf } from './chord-letters';
import { pitchClass } from './chords';
import { isMinorMode } from './roman-numerals';
import type { HarmonyKey } from './roman-numerals';
import type { Voice } from './voice-leading';

/** The music services the Harmony row reads the sounding pitches and the key with. */
export type HarmonyServices = {
  pitches: MusicPitchesService;
  key: MusicKeyService;
  modes: MusicModesService;
  words: MusicWordsService;
};

const SEMITONES_PER_OCTAVE = 12;
const TONIC_OCTAVE = 4;

/** The music services, or undefined when the music plugin is off. */
export function findHarmonyServices(api: PluginApi): HarmonyServices | undefined {
  const pitches = api.services.find<MusicPitchesService>('music.pitches');
  const key = api.services.find<MusicKeyService>('music.key');
  const modes = api.services.find<MusicModesService>('music.modes');
  const words = api.services.find<MusicWordsService>('music.words');
  if (pitches === undefined || key === undefined || modes === undefined || words === undefined) {
    return undefined;
  }
  return { pitches, key, modes, words };
}

/** The chord all threads sound now, and the chord just before the last note started, each pitch a voice. */
export type ChordsNow = { now: Voice[]; before: Voice[] };

// One thread's note sounding now, as music lists it: its pitches, its start, and the pitches just before it.
type ThreadSounding = { thread: number; semitones: number[]; since: number; before: number[] };

// Notes that start together can differ by a rounding error in their run times.
const SAME_MOMENT_SECONDS = 0.001;

// The field comes from another plugin, so each part is checked before it is used.
function semitonesList(field: PlainValue | undefined): number[] {
  if (!isList(field)) return [];
  return field.filter((semitones): semitones is number => Number.isInteger(semitones));
}

function soundingOf(thread: ThreadStatus): ThreadSounding | undefined {
  const field = thread.fields['music.sounding'];
  if (!isPlainObject(field) || typeof field.since !== 'number') return undefined;
  const semitones = semitonesList(field.semitones);
  return { thread: thread.id, semitones, since: field.since, before: semitonesList(field.before) };
}

function voicesOf(thread: number, semitones: readonly number[]): Voice[] {
  return semitones.map((pitch, index) => ({ voice: `${thread}.${index}`, semitones: pitch }));
}

/** The chord now, and the chord before it: a thread whose note started last gives its pitches before that note, the others the note they hold. */
export function listChords(threads: readonly ThreadStatus[]): ChordsNow {
  const soundings = threads.flatMap((thread) => soundingOf(thread) ?? []);
  const lastStart = Math.max(...soundings.map((sounding) => sounding.since));
  const before = soundings.flatMap((sounding) => {
    const isNew = Math.abs(sounding.since - lastStart) < SAME_MOMENT_SECONDS;
    return voicesOf(sounding.thread, isNew ? sounding.before : sounding.semitones);
  });
  const now = soundings.flatMap((sounding) => voicesOf(sounding.thread, sounding.semitones));
  return { now, before };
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
  const tonicLetter = letterOf(tonic);
  if (tonicSemitones === undefined || tonicLetter === undefined) return undefined;
  const modeSemitones = services.modes.listModes().find(({ name }) => name === mode)?.semitones;
  return { tonic: tonicSemitones, tonicLetter, isMinor: isMinorMode(modeSemitones ?? []) };
}

// Twelve notes up from the tonic reach its octave in every mode, so they hold each of the mode's notes.
function keyOfProject(services: HarmonyServices): HarmonyKey {
  const notes = services.key.scaleNotes(SEMITONES_PER_OCTAVE);
  const semitones = notes.flatMap((note) => services.pitches.semitonesOf(note) ?? []);
  const tonic = semitones[0] ?? 0;
  // Letters spell the tonic as the key settings name it, like E♭ rather than D♯.
  const tonicLetter = letterOf(services.key.spellInProjectKey(tonic).name) ?? 0;
  const isMinor = isMinorMode(semitones.map((note) => pitchClass(note - tonic)));
  return { tonic, tonicLetter, isMinor };
}

/** The key the harmony is heard in: the first thread's key, else the project's key settings. */
export function keyNow(threads: readonly ThreadStatus[], services: HarmonyServices): HarmonyKey {
  return keyOfThread(threads[0]?.fields['music.key'], services) ?? keyOfProject(services);
}
