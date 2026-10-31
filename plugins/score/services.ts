import type { Fraction, HeadlessRender, Project } from '@rbs/plugin-api';

/** A written pitch: a letter `C` to `B`, how many semitones it is raised (1) or lowered (-1), and its octave, where C4 is middle C. */
export type ScorePitch = { step: string; alter: number; octave: number };

/** A drum as sheet music writes it: its standard short name, like `sn` for a snare drum, and its line on a drum staff. */
export type ScoreDrum = { shortName: string; step: string; octave: number };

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

/** One note head (or rest) as it is written. A played note that no single note head can show is written as several, tied. */
export type WrittenNote = {
  // Empty in both lists: a rest.
  pitches: ScorePitch[];
  drums: ScoreDrum[];
  // The note head's value: 1 is a whole note, 1/4 a quarter note. Always one over a power of two.
  value: Fraction;
  dots: number;
  // How long it really lasts, in whole notes, after dots and tuplets.
  length: Fraction;
  isTiedToNext: boolean;
  tuplet?: ScoreTuplet;
  // Only on the first note head after a change.
  change?: ScoreChange;
  marks?: NoteMarks;
};

/** One bar of a part. */
export type ScoreMeasure = { notes: WrittenNote[] };

/** A key signature: `fifths` counts sharps (more than 0) or flats (less than 0). */
export type ScoreKey = { tonic: { step: string; alter: number }; mode: string; fifths: number };

/** A time signature, like 3 beats of 1/4. */
export type ScoreMeter = { beatsPerBar: number; beatValue: Fraction };

/** The pitches or the drums of one thread, as one staff. */
export type ScorePart = {
  // The thread's name, from its Start block; empty when it has none.
  name: string;
  clef: 'treble' | 'bass' | 'percussion';
  // At the start of the part; later changes are on the notes.
  key: ScoreKey;
  meter: ScoreMeter;
  measures: ScoreMeasure[];
  // The length of the short bar before bar 1, in whole notes, from `music.pickup`.
  pickup?: Fraction;
};

/** A project's music as sheet music: one part for each thread's pitches, and one for its drums. */
export type Score = {
  title: string;
  // Quarter notes per minute at the start.
  tempo: number;
  parts: ScorePart[];
};

/** The `score` service: reads what a headless render played as sheet music, for the sheet music exporters and the Live score (11 §6.2, §6.4). */
export type ScoreService = {
  /** Turns the `music.notePlayed` messages of a render of this project into a score. */
  read(project: Project, render: HeadlessRender): Score;
  /** Where a drum sits on a drum staff, by its instrument's full name, like `drums.snare`: the same place the exporters use. */
  placeDrum(instrument: string): ScoreDrum;
};
