import type { ExportCtx, Fraction, Project, SentMessage } from '@rbs/plugin-api';
import type { KitPlace } from '../drums/services';
import type { StartingMusic } from '../music/services';

/** A written pitch: a letter `C` to `B`, how many semitones it is raised (1) or lowered (-1), and its octave, where C4 is middle C. */
export type ScorePitch = { step: string; alter: number; octave: number };

/** A drum as sheet music writes it, by the standard drum key: its sound and name in the language shown, its LilyPond drum name, its line or space, its head, its staff, and its General MIDI drum key. A sound outside the drum kit goes on the one-line percussion staff (the percussion line). */
export type ScoreDrum = {
  instrument: string;
  name: string;
  lilypondName: string;
  step: string;
  octave: number;
  head: KitPlace['head'];
  staff: 'kit' | 'line';
  midiKey: number;
};

/** Notes played in the time of fewer, like 3 in the time of 2. `place` says where in the group this note is. */
export type ScoreTuplet = {
  actual: number;
  normal: number;
  place: 'first' | 'middle' | 'last' | 'only';
};

/** A key, meter or tempo change, written just before the note it comes with. A meter change starts a new bar. */
export type ScoreChange = { key?: ScoreKey; meter?: ScoreMeter; tempo?: number };

/** A crescendo hairpin opens out (louder); a decrescendo closes (softer). */
export type HairpinKind = 'crescendo' | 'decrescendo';

/** Markings on a note head, from music's staccato, slur, accent, crescendo and volume blocks. */
export type NoteMarks = {
  isStaccato?: boolean;
  isAccented?: boolean;
  // A dynamic mark, `ppp` to `fff`, where the volume changes to another mark's range.
  dynamic?: string;
  // A slur or hairpin starts on the first note inside its block and ends on the last.
  slur?: 'start' | 'end';
  hairpinStart?: HairpinKind;
  hairpinEnd?: HairpinKind;
};

/** One verse's syllable under a note, and whether it is a whole word or begins, goes on with or ends one. */
export type ScoreLyric = {
  // 1 for the first verse.
  verse: number;
  text: string;
  syllable: 'single' | 'begin' | 'middle' | 'end';
};

/** Where a written note came from, for the Live score: when it sounds, in seconds of run time, for how long, and the blocks that played it, in the order of its pitches and drums. A rest has no blocks. */
export type NoteSource = {
  at: number;
  seconds: number;
  block: string;
  pitchBlocks: string[];
  drumBlocks: string[];
};

/** One note head (or rest) as it is written. A played note that no single note head can show is written as several, tied. */
export type WrittenNote = {
  // Empty in both lists: a rest.
  pitches: ScorePitch[];
  drums: ScoreDrum[];
  // Only on a percussion line, where the sound changes: the names to write above the note.
  soundNames?: string[];
  // The note head's value: 1 is a whole note, 1/4 a quarter note. Always one over a power of two.
  value: Fraction;
  dots: number;
  // How long it really lasts, in whole notes, after dots and tuplets.
  length: Fraction;
  isTiedToNext: boolean;
  // Only when true: it can join the beam of the note before it in its bar, when both sound.
  canJoinBeam?: true;
  // Only when some pitches of a chord are tied on their own: their places in `pitches`.
  tiedPitches?: number[];
  // A rest filling a whole bar, written as a whole rest in any meter; its `length` is the bar's.
  isWholeBarRest?: boolean;
  tuplet?: ScoreTuplet;
  // Only on the first note head after a change.
  change?: ScoreChange;
  marks?: NoteMarks;
  // Only on the first note head of a note with words.
  lyrics?: ScoreLyric[];
  // Only in the Live score's parts; a note split into tied heads gives each head its share of the time.
  source?: NoteSource;
};

/** One bar of a part. `isCutShort` is only on a bar a meter change ends before it is full. */
export type ScoreMeasure = { notes: WrittenNote[]; isCutShort?: boolean };

/** A key signature: `fifths` counts sharps (more than 0) or flats (less than 0). `mode` is `major`, `minor`, `ionian`, `dorian`, `phrygian`, `lydian`, `mixolydian`, `aeolian` or `locrian`; any other mode is written as major or minor. */
export type ScoreKey = { tonic: { step: string; alter: number }; mode: string; fifths: number };

/** A time signature, like 3 beats of 1/4, and the numbers it shows: 2 beats of 3/8 shows 6 over 8. */
export type ScoreMeter = StartingMusic['meter'] & { top: number; bottom: number };

/** Gives the numbers a time signature shows for one of music's meters. */
export type MeterNumbers = (meter: StartingMusic['meter']) => { top: number; bottom: number };

/** The pitches or the drums of one thread, as one staff. */
export type ScorePart = {
  // The thread's name, from its Start block; empty when it has none.
  name: string;
  // A drum kit has a five-line percussion staff; its percussion line has one line. A very low part is
  // on a bass clef that sounds an octave down (`bass-8vb`), a very high one on a treble clef an octave up.
  clef: 'treble' | 'bass' | 'bass-8vb' | 'treble-8va' | 'percussion' | 'percussion-line';
  // At the start of the part; later changes are on the notes.
  key: ScoreKey;
  meter: ScoreMeter;
  measures: ScoreMeasure[];
  // The length of the short bar before bar 1, in whole notes, from `music.pickup`.
  pickup?: Fraction;
};

/** A project's music as sheet music: one part for each thread's pitches, one for its drum kit, and one for its other sounds (the percussion line). */
export type Score = {
  title: string;
  // Quarter notes per minute at the start.
  tempo: number;
  parts: ScorePart[];
  // One line for each pitch played between two keys, which is written at the nearest key, in the
  // language shown, like `450 Hz is written as A4, +38.9 cents away.`, for the top of a file.
  rounded: string[];
};

/** A key, meter or tempo a thread set before a note, as music's messages said it: the key's tonic and mode by music's names, like `Bb` and `major`. A later one of the same kind wins. */
export type HeardChange = {
  key?: { tonic: string; mode: string };
  meter?: ScoreMeter;
  tempo?: number;
};

/** One note the Live score heard, in the order its thread played: its pitches and drums with the blocks that gave them, where it starts and how long it is in whole notes and in seconds of run time, and what its thread changed since its note before. */
export type HeardNote = {
  // `isHeld`: a tie held the pitch on from the note before, so it is tied, not struck again.
  pitches: { text: string; hz?: number; isHeld?: boolean; block: string }[];
  drums: { instrument: string; block: string }[];
  block: string;
  start: Fraction;
  value: Fraction;
  at: number;
  seconds: number;
  change?: HeardChange;
};

/** One thread's music as the Live score writes it: its pitches, its drum kit and its percussion line, each a part when it played any, and the tempo it starts at. */
export type HeardScore = { pitch?: ScorePart; kit?: ScorePart; line?: ScorePart; tempo: number };

/** One note a thread played, as singers follow it: when it sounds, in seconds of run time, and the words typed in it. */
export type SungNote = {
  // Counted from 1, in the order the threads started.
  thread: number;
  // The top block of its thread's stack, and the name of its Start block; each empty when not known.
  stack: string;
  name: string;
  block: string;
  at: number;
  seconds: number;
  // No pitch sounds: a rest, or only drums.
  isRest: boolean;
  // It starts on a bar line.
  isBarStart: boolean;
  // Its syllable in each verse that has one.
  lyrics: ScoreLyric[];
  // How many print blocks with typed words it has, also those whose words are `...`.
  verseCount: number;
};

/** Whose bars a part is written in: its `own` thread's, or bars `shared` by every part, for a file whose bars start together in every part. */
export type ScoreBars = 'own' | 'shared';

/** The `score` service: reads what a headless render played as sheet music, for the sheet music exporters and the Live score. */
export type ScoreService = {
  /** Renders the project for an exporter, cutting a `forever` at 10 minutes, and turns its `music.notePlayed` messages into a score. Each part starts at the project's starting music, as Play does. With pitches between two keys it warns once that the file lists them. Undefined, after a warning that there is nothing to save, when no note played. */
  read(
    project: Project,
    ctx: Pick<ExportCtx, 'render'>,
    bars?: ScoreBars,
  ): Promise<Score | undefined>;
  /** When the live run is heard at this run time, reads what it played before then as sheet music and hands it to `use`, for the blocks that save a score while a program runs. Without the sound of each note, no volume marks are written. Warns, and skips `use`, when no note played yet. Does nothing in a headless render, like an export. */
  readWhenHeard(runTime: number, use: (score: Score) => void, bars?: ScoreBars): void;
  /** Writes the notes one thread played so far as sheet music, by the same rules as `read`, each written note keeping its time and blocks, for the Live score. `pickup` is its stack's, from `pickupOf`. */
  writeHeard(notes: readonly HeardNote[], pickup: Fraction | undefined): HeardScore;
  /** The thread and change of a `music.keyChanged`, `music.meterChanged` or `music.tempoChanged` message, for the Live score. Undefined for any other message, or a meter no sheet music can show, which leaves the part in the meter it had. */
  readChange(message: SentMessage): { thread: number; change: HeardChange } | undefined;
  /** The pickup of the stack with this top block: its first `music.pickup` block's typed length, in whole notes; undefined without one. */
  pickupOf(project: Project, stack: string): Fraction | undefined;
  /** Counts one thread's waits in seconds in this project, from the run time it started at. Give it each note the thread plays, in order: it gives the rest its waits have put before that note, in whole notes, as `read` writes it. */
  countWaits(
    project: Project,
    startedAt: number,
  ): (note: Pick<HeardNote, 'start' | 'value' | 'at' | 'seconds'>) => Fraction;
  /** Whether any note of the project has words, without playing it. */
  hasLyrics(project: Project): boolean;
  /** Reads the messages of one run, live or rendered, in the order they were sent, and gives each `music.notePlayed` as a sung note, by the same rule for words as `read`. A muted stack's notes keep their words, so people can sing them. `readProject` gives the project that is playing. */
  readSungNotes(readProject: () => Project): (message: SentMessage) => SungNote | undefined;
  /** How a drum is written, by its instrument's full name, like `drums.snare`: the same place, head and staff the exporters use. */
  placeDrum(instrument: string): ScoreDrum;
  /** The key signature of a key by music's names, like `Bb` and `major`, for the MIDI exporter. */
  keySignature(tonic: string, mode: string): ScoreKey;
  /** The numbers a time signature shows for one of music's meters, by the same rule as a part's meters, for the MIDI exporter. */
  meterNumbers: MeterNumbers;
  /** The General MIDI program (0 to 127) an instrument plays as, like 40 for `sound.violin`, for the MIDI exporter. */
  programOf(instrument: string): number;
  /** Our nearest instrument for a General MIDI program (0 to 127), like `sound.violin` for 40, for the importers. Every program `programOf` writes reads back as its instrument. */
  instrumentOf(program: number): string;
  /** Our nearest drum for a General MIDI drum key, like `drums.snare` for 38, for the importers. */
  drumOf(key: number): string;
  /** Our drum for a General MIDI drum key in a notation file: the drum placed at the note's line when the key is one of its keys, else `drumOf`. So the tom, written with key 41, isn't read as the floor tom. */
  drumOfKeyAt(key: number, placed: string): string;
};
