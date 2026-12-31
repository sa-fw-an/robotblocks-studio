import type { Fraction, PluginApi } from '@rbs/plugin-api';

/** A pitch as the `music.pitch` slot saves it, like `{ name: 'fa#', octave: 4 }`. */
export type SongPitch = { name: string; octave: number };

/** A hairpin in sheet music: the notes under it get louder or softer. */
export type Hairpin = 'crescendo' | 'decrescendo';

/** One note of an imported part. Times are exact fractions of a whole note from the start of the song. */
export type ImportedNote = {
  start: Fraction;
  length: Fraction;
  // The MIDI key number, 60 for middle C, so notes of one pitch are known as one, however spelled.
  // A quarter tone is part way between two keys, like 60.5.
  key: number;
  // The pitch as the file spells it. Without it, the pitch is spelled by the song's key.
  pitch?: SongPitch;
  // How many semitones above the pitch it is written at it sounds, less than 0 for below: 0.5 for a quarter tone.
  offset?: number;
  // In a drum part: the kit sound, as a drum slot saves it, like `snare`.
  drum?: string;
  // The file ties it into the next note of its key, which starts as it ends. Import Music joins the two.
  isTiedToNext?: boolean;
  // The file marks it staccato, so it sounds short.
  isStaccato?: boolean;
  // The file marks it with an accent, so it sounds louder.
  isAccented?: boolean;
  // It is under a hairpin: each note gets louder (crescendo) or softer (decrescendo).
  hairpin?: Hairpin;
  // How loud it plays, 0 to 100, from the file's dynamics marks. Without it, it plays at music's starting volume.
  volume?: number;
  // The words sung on it: a line for each verse. A syllable whose word goes on in the next note ends with `-`.
  lyrics?: string[];
};

/** One part of an imported song: it becomes one Start stack. */
export type ImportedPart = {
  // The part's name in the file, or ''.
  name: string;
  // Our full instrument name, like `sound.violin`. A drum part has none.
  instrument: string;
  isDrums: boolean;
  notes: ImportedNote[];
};

/** A tempo (in quarter notes a minute), meter, key or pickup, from a time in whole notes on. */
export type SongChange = { at: Fraction } & (
  | { kind: 'tempo'; quartersPerMinute: number }
  | { kind: 'meter'; beats: number; beatValue: Fraction }
  | { kind: 'key'; key: { tonic: string; mode: string } }
  // A short bar before bar 1, in whole notes; only at the start.
  | { kind: 'pickup'; length: Fraction }
);

/** A song read from any music file, in one shape the same for every file type. */
export type ImportedSong = { changes: SongChange[]; parts: ImportedPart[] };

/** One song of a file, with its title ('' when the file gives none). Most files hold one song. `hasMovedNotes` when the reader moved notes to a grid, so they start a little off the file's times. */
export type NamedSong = { title: string; song: ImportedSong; hasMovedNotes?: boolean };

/** The songs of a file, or a text key of the reader's plugin that says what is wrong with the file. */
export type SongsRead = { songs: NamedSong[] } | { problem: string };

/** A file type Import Music can read, added by the plugin that reads it, like MIDI files by `import-midi`. */
export type SongFileType = {
  // The file name endings it reads, small letters with the dot, like `.mid`.
  extensions: string[];
  /** Reads a file's bytes. The file is the user's own, so a broken file gives a problem, never an error. */
  read(bytes: Uint8Array): SongsRead;
};

/** A file type with its reader plugin's words, so its problems are said in that plugin's own words. */
export type SongReader = SongFileType & {
  /** The words of one of the reader plugin's text keys, for its problems. */
  findText(key: string): string;
};

/** A sign or words that make play jump: a segno or coda marks where its bar starts; the others,
 * D.C. (da capo), D.S. (dal segno), Fine and To Coda, act at their bar's end. */
export type JumpMark = 'segno' | 'coda' | 'toCoda' | 'fine' | 'daCapo' | 'dalSegno';

/** Where a bar (a measure) sits in a file's repeats and jumps, so a reader can play its bars in order. */
export type BarRepeat = {
  // A forward repeat sign at the bar's start.
  startsRepeat: boolean;
  // How many times in all the repeat that ends at the bar's end plays, like 2, or 0 when none ends there.
  endsRepeat: number;
  // The numbers of the ending (volta) the bar is in, like [1] or [1, 2]; empty for a bar in no ending.
  endings: number[];
  // The repeat that ends at the bar's end is played again after a D.C. or D.S. jump, when the file says so.
  isRepeatedAfterJump: boolean;
  jumps: JumpMark[];
};

/** One bar (a measure) of a part: its notes and changes, timed from the bar's start, and how long it lasts. */
export type SongBar = { notes: ImportedNote[]; changes: SongChange[]; length: Fraction };

/** A part's bars as the file writes them, and their indexes in played order. */
export type PlayedBars = { bars: readonly SongBar[]; order: readonly number[] };

/** Each part's notes, and every part's changes, timed from the start of the song. */
export type TimedSong = { notes: ImportedNote[][]; changes: SongChange[] };

/** The grace notes before one main note: slashed (an acciaccatura) or not (an appoggiatura), and
 * each one's written length in whole notes, when the file gives it. */
export type GraceGroup = { isSlashed: boolean; written: (Fraction | undefined)[] };

/** A written pitch's MIDI key; when a pitch slot can spell it, its spelling; and for a quarter tone, its offset from there. */
export type WrittenPitch = { key: number; pitch?: SongPitch; offset?: number };

/** The `import-song` service: the one Import Music window and the one way to write blocks, for every file type. */
export type ImportSongService = {
  /** Adds a file type to Import Music. Called in the reader plugin's `start` with its own `api`: problems are said
   * in its words, and it gets a file opener, so the app's Open a file… and a dropped file open here, already read. */
  addReader(fileType: SongFileType, readerApi: PluginApi): void;
  /** Every file type added so far, for the window. */
  listReaders(): SongReader[];
  /** Adds every part of a song as Start stacks, side by side, in one edit step, as Add to project does.
   * Gives false, and adds nothing, when its note lengths are too odd to write as blocks, or it needs too many. */
  addSong(song: ImportedSong): boolean;
  /** Our nearest instrument for a General MIDI program (0 to 127), like `sound.violin` for 40. */
  instrumentOf(program: number): string;
  /** The nearest kit sound for a General MIDI drum key, like `snare` for 38. */
  drumOf(key: number): string;
  /** The kit sound for a General MIDI drum key in a notation file, like MusicXML: the drum at the note's staff place (`placed`, from `drumOnStaff`) when the key is one of its keys, else `drumOf`. So the tom, written with key 41, isn't read as the floor tom. */
  drumOfKeyAt(key: number, placed: string): string;
  /** The kit sound at a place on a drum staff with a head (`normal`, `x`, `diamond`, `triangle`), by the standard drum key. A one-line percussion staff reads fewer places. */
  drumOnStaff(step: string, octave: number, head: string, isOneLineStaff: boolean): string;
  /** The bars' indexes in played order: each repeat played again, each ending only on its own pass,
   * then D.C. and D.S. jumps. Undefined when the bars would play too long, for a broken file. */
  playOrder(bars: readonly BarRepeat[]): number[] | undefined;
  /** Times every part's bars from the start of the song, after the changes it starts with. Where play goes back or
   * skips on, the tempo, meter and key written before that bar hold again. */
  timeBars(parts: readonly PlayedBars[], startChanges: readonly SongChange[]): TimedSong;
  /** How long each grace note of a group plays, from the start of the main note, which plays the rest. */
  graceLengths(mainLength: Fraction, group: GraceGroup): Fraction[];
  /** A pitch written as a letter, sharps (above 0) or flats (below 0) and octave, like F♯4, as a key and spelling. */
  writtenPitch(letter: string, alter: number, octave: number): WrittenPitch | undefined;
  /** The volume, 0 to 100, a dynamics mark like `mf` plays at, or undefined for a word that is no such mark. */
  volumeOf(mark: string): number | undefined;
};
