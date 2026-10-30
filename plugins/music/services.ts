import type { BlockCtx, Change, Fraction, MayPause, PlainObject, ThreadId } from '@rbs/plugin-api';

/** What a thread has played so far, as v3's turtle pitch number, turtle notes played and turtle note value read it. */
export type PlayedSoFar = {
  // The last pitch played (sol 4 before any), as a pitch number from the asking thread's offset.
  pitchNumber: number;
  wholeNotesPlayed: Fraction;
  // As `note-value` gives it: the note being built, else the last note's value, else 0.
  noteValue: Fraction | number;
};

/** The `music` service: what other plugins' blocks ask of the note their thread is building (11 §5.5). */
export type MusicService = {
  /** Adds a drum or sound effect, by instrument name, to the note this thread is building. Outside a note it plays as a 1/4 note and waits for it (11 §5.6). */
  playDrum(ctx: BlockCtx, drum: string): MayPause<void>;
  /** From now on this thread plays each pitch as this drum, or as pitches again when undefined. Gives back the drum it replaced (`set-drum`, 11 §5.6). */
  setDrumForPitches(ctx: BlockCtx, drum: string | undefined): string | undefined;
  /** From now on this thread plays this drum, by instrument name, at this volume (0 to 100) instead of the note's volume (`set-drum-volume`, 11 §5.6). */
  setDrumVolume(ctx: BlockCtx, drum: string, volume: number): void;
  /** What another running thread has played so far, for ensemble's blocks. Undefined once that thread has ended (11 §6.3). */
  readPlayed(ctx: BlockCtx, thread: ThreadId): PlayedSoFar | undefined;
  /** A pitch value as v3 prints it, like C4 or F♯4, for logic's print and plus. Undefined when the value isn't a pitch. */
  pitchText(ctx: BlockCtx, value: PlainObject): string | undefined;
};

/** The `music.tempo` service: the tempo a tool's preview plays at, as v3's tools play at the master tempo (07 §7). */
export type MusicTempoService = {
  /** The project's starting tempo, in quarter notes a minute: the tempo setting, 90 unless changed. */
  projectTempo(): number;
};

/** The `music.pitches` service: how a tool reads the pitches saved in its blocks, so each tool reads them the same way (11 §9). */
export type MusicPitchesService = {
  /** Semitones above C0 of a pitch as a pitch slot saves it, like `{ name: 'sol', octave: 4 }`, `fa#` or `Bb`, with solfège as fixed do. Undefined when the name isn't a pitch. */
  semitonesOf(pitch: { name: string; octave: number }): number | undefined;
  /** How many hertz a pitch this many semitones above C0 sounds at, in equal temperament with A4 at 440 Hz, as tools preview. */
  hertzOfSemitones(semitones: number): number;
};

/** A mode by music's name, like `dorian`, and the semitones above its tonic of each of its notes. */
export type NamedMode = { name: string; semitones: readonly number[] };

/** The `music.modes` service: v3's list of modes, so a tool shows the same modes `set-key` knows (11 §5.5). */
export type MusicModesService = {
  /** Every mode a key can use, in the order of v3's mode picker, other names for the same mode included. */
  listModes(): NamedMode[];
};

/** The `music.tuning` service:what a tool reads and changes of the project's temperaments (07 §8). */
export type MusicTuningService = {
  /** The step ratios above the base pitch of a temperament by music's name, the custom one included. Undefined for an unknown name. */
  ratiosOf(name: string): readonly number[] | undefined;
  /** The custom temperament as people write it. */
  customTemperament(): CustomTemperament;
  /** The changes that set the custom temperament to this, for the tool's own edit step. Undefined when it breaks the rules: 1/1 first, each ratio bigger than the last, all below the octave, which is above 1/1. */
  customTemperamentChanges(custom: CustomTemperament): Change[] | undefined;
};

/** The custom temperament as people write it: one ratio per step, like `1/1` or `1.0595`, and the ratio it repeats at, v3's octave space, like `2/1`. */
export type CustomTemperament = { ratios: readonly string[]; octave: string };
