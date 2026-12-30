import type { BlockId, Fraction, PluginMemory, ThreadId } from '@rbs/plugin-api';
import type { SoundEffect } from '../sound/services';
import type { ChordNote } from './chords';
import type { PitchValue } from './pitch-names';
import type { Key } from './scales';
import type { MixSlider } from './mix-volumes';
import type { Groove } from './services';
import { DEFAULT_VOLUME } from './settings';
import type { CustomTemperamentText } from './temperaments';

/** The block that set a tempo, and the tempo typed in it then, in quarter notes a minute; null when a Value block worked it out. */
export type TempoSource = { block: BlockId; typed: number | null };

/** A run of notes at one tempo. Seconds are worked out fresh from its start, so they never drift. */
export type TempoStretch = { seconds: number; wholeNotes: Fraction; bpm: number };

/** How many beats make a bar, and the note value of one beat, like 4 and 1/4 for 4/4. */
export type Meter = { beatsPerBar: number; beatValue: Fraction };

/** Where the latest meter change started a new bar, and how many bars and beats came before it, after the pickup. */
export type MeterStart = { place: Fraction; barsBefore: number; beatsBefore: number };

/** One pitch ready to play: its hertz, the words the `music.notePlayed` message uses for it, the block that gave it,
 * and the semitones the Holders around that block raise its written pitch (null when not one even shift). */
type SoundingPitch = { hz: number; text: string; block: BlockId; shift: number | null };

/** A pitch as the pitch Holders around it move it, and the part of a semitone (like `transpose` 0.5) its name can't hold. */
export type MeasuredPitch = { pitch: PitchValue; partSemitones: number };

/** A note sounding now: each pitch as its nearest semitone above C0, the run time it started, and the pitches
 * this thread sounded just before it (none after a gap), so the Harmony row compares one chord with the one before. */
export type Sounding = { semitones: number[]; since: number; before: number[] };

/** One drum ready to play, by instrument name, and the block that gave it. */
type SoundingDrum = { drum: string; block: BlockId };

/** What the pitch, drum and other blocks inside a `note` add to it. `neighbours` are for `neighbour`. */
export type NoteBeingBuilt = {
  // The block that plays the note: a note block, or a pitch or drum played on its own.
  block: BlockId;
  value: Fraction;
  // The value before swing changed it, which `note-value` gives.
  beforeSwing: Fraction;
  pitches: SoundingPitch[];
  drums: SoundingDrum[];
  neighbours: SoundingPitch[];
  // Inside `arpeggio`, the pitches for each note of the chord, played one after another.
  arpeggio: NoteBeingBuilt[];
  // The first pitch added, which becomes the thread's last pitch when the note plays.
  firstPitch: PitchValue | null;
  // That pitch as written, before transpose, invert or set-octave moved it: scalar steps count from it.
  firstWrittenPitch: PitchValue | null;
  // Every named pitch it plays, intervals too, in order, which `interval-number` and `current-interval` measure.
  namedPitches: PitchValue[];
};

/** An action to start at a run time while a note plays. "On every beat" starts it as a helper thread;
 * the note, strong beat and weak beat hooks run it inside this thread, on this turtle. */
export type HelperStart = { time: number; stack: string; isInThread: boolean };

/** How a note slides into its pitch inside a `glide`: each pitch starts at `fromRatio` times its own hertz. */
export type PlannedGlide = { fromRatio: number; seconds: number };

/** A `neighbour` (scale steps) or `semitone-neighbour` (semitones) around the notes inside, each part lasting `value`. */
export type Neighbour = { move: 'scalar' | 'semitone'; steps: number; value: Fraction };

/** Inside `neighbour`, the note sounds as three parts: its pitches for `seconds`, these pitches for `seconds`, then its pitches again. */
export type PlannedNeighbour = { pitches: SoundingPitch[]; seconds: number };

/** The run times the moves made inside one note take, and that note's number in its thread. */
export type NoteMoves = { note: number; start: number; end: number };

/** The beats the project's swing moves: where they count from, and the value of one. */
export type SwingGrid = { from: Fraction; beat: Fraction };

/** A note worked out to seconds, ready to book. `soundLength` differs from `end - start` for staccato and slur. */
export type PlannedNote = {
  block: BlockId;
  pitches: SoundingPitch[];
  drums: SoundingDrum[];
  instrument: string;
  // The volume the pitches play at; each drum plays at its own in `drumVolumes`.
  volume: number;
  // Inside a crescendo, the volume the pitches swell to by the note's end; null outside one.
  endVolume: number | null;
  drumVolumes: Readonly<Record<string, number>>;
  pan: number;
  vibrato: { depth: number; rateHz: number } | null;
  effects: SoundEffect[];
  // How loud each harmonic is, 0 to 1. Empty keeps the instrument's own.
  partials: number[];
  glide: PlannedGlide | null;
  neighbour: PlannedNeighbour | null;
  // Inside a tie, the hertz of the pitches still sounding from the note before, which are not struck again.
  heldPitches: number[];
  // For a note a tie joined from several: each pitch's block in every note joined, earlier first. Else empty.
  tiedPitchBlocks: BlockId[][];
  // Inside a tie, for each pitch: its block in every earlier note it is held on from, earlier first. Else empty.
  heldFromBlocks: BlockId[][];
  // The semitones the Holders around the note block raise a written pitch; null when not one even shift.
  shift: number | null;
  start: number;
  end: number;
  // The tempo it plays at, in quarter notes per minute.
  bpm: number;
  soundLength: number;
  // Null inside a `swing` block, so its notes don't swing twice.
  swingGrid: SwingGrid | null;
  wholeNotesBefore: Fraction;
  noteValue: Fraction;
  helperStarts: HelperStart[];
  notation: NoteNotation;
  // One for each note block it came from: a note a tie joined has several, and a later part of an arpeggio none.
  moves: NoteMoves[];
};

/** What sheet music writes on a note: a staccato or slur, a crescendo or decrescendo hairpin, and an accent. */
export type NoteNotation = {
  articulation: Articulation['kind'] | null;
  hairpin: 'crescendo' | 'decrescendo' | null;
  isAccented: boolean;
};

/** A staccato makes each note sound only `length`; a slur makes it sound `length` longer. */
export type Articulation = { kind: 'staccato' | 'slur'; length: Fraction };

/** In each pair of notes of `value`, the first is longer by `amount` and the second shorter by it (`swing`). */
export type Swing = { amount: Fraction; value: Fraction; isSecond: boolean };
/** The temperament a thread chose with `set-temperament`, and its base pitch. A named custom temperament brings its ratios and octave. */
export type TemperamentChoice = { name: string; base: PitchValue; custom?: CustomTemperamentText };

/** A mode made by `define-mode`: the steps above the tonic of each note, and how many steps make the octave it was made in. */
export type DefinedMode = { offsets: number[]; stepsPerOctave: number };

/** An `invert` around a pitch: even, odd (around the half step above) or by scale steps. */
// Scalar's center is its place on the key's scale (scale-places.ts), the others' semitones from C0.
export type Inversion = {
  center: number;
  // Kept too, so a temperament like `equal-19` mirrors by its own steps.
  centerPitch: PitchValue;
  style: 'even' | 'odd' | 'scalar';
};

/** A change to every pitch inside a Holder: semitones (`transpose`), a sharp or flat added to its letter (`sharp`, `flat`), its letter's sign set (`accidental`), scale steps (`scalar-transpose`) or an `invert`. */
export type PitchChange =
  | { kind: 'semitones'; semitones: number }
  | { kind: 'accidental'; semitones: number }
  | { kind: 'set-accidental'; accidental: number }
  | { kind: 'scale-steps'; steps: number }
  | { kind: 'invert'; inversion: Inversion };

/** An action that starts as a helper thread on every beat or note of this thread, on one beat of each bar, or on the weak beats. */
export type BeatHook =
  | { every: 'beat' | 'note' | 'weak-beat'; action: string }
  | { every: 'strong-beat'; beat: number; action: string };

/** Music's memory for one thread: its place in the music, its sound, and the note it is building. */
export type MusicThreadMemory = {
  // The thread's place in the music, in whole notes, kept exact.
  wholeNotesPlayed: Fraction;
  // Null until the first note, which starts it at the thread's own time.
  stretch: TempoStretch | null;
  // The beat of the bar and the bar the latest note or rest started on, for the Status tool, as `beat-count` and `bar-count` count them.
  beat: Fraction;
  bar: number;
  // How long the music before bar 1 is, in whole notes, from `pickup`.
  pickup: Fraction;
  // Fields that are null follow the master tempo or the plugin's settings.
  tempo: number | null;
  // The block that set `tempo`, so a change to that block is heard while the program plays.
  tempoSource: TempoSource | null;
  meter: Meter | null;
  // Null until the meter changes after the pickup.
  meterStart: MeterStart | null;
  key: Key | null;
  movableDo: boolean | null;
  instrument: string | null;
  // From `set-default-instrument`: under any `set-instrument`, like the bottom of the instrument list.
  defaultInstrument: string | null;
  volume: number;
  crescendo: number;
  // Inside `accent`, which sheet music marks on each note.
  isAccented: boolean;
  vibrato: { intensity: number; rate: Fraction } | null;
  // From `staccato` or `slur`, whichever is innermost; both are kept on one list.
  articulation: Articulation | null;
  // Dots, tuplets and `multiply-note-value` multiply every note value inside them.
  lengthFactor: Fraction;
  // The dots around this point, counted together.
  dotCount: number;
  // Scale steps each added pitch is also played at, from `scalar-interval`.
  intervals: number[];
  building: NoteBeingBuilt | null;
  // The first pitch of the last note played, and of the note before it.
  lastPitch: PitchValue | null;
  // The hertz the last note's first pitch sounded at, so a custom temperament's step can be read back.
  lastHz: number | null;
  // The last note's first pitch as written, before the pitch Holders and set-octave moved it, and the note's before it.
  // Blocks that walk or measure the scale read these, so a transpose around them never moves a pitch twice.
  lastWrittenPitch: PitchValue | null;
  writtenBeforeLast: PitchValue | null;
  // The named pitches of the last note played that had any.
  lastNotePitches: PitchValue[];
  // The note sounding now, null between notes, for the Status tool's Harmony row.
  sounding: Sounding | null;
  // The pitches of the last note that sounded and the run time it ended, so the next note knows what came before it.
  lastSounded: { semitones: number[]; end: number } | null;
  // The value of the last note this thread played, after swing and tie, which `note-value` gives outside a note.
  lastNoteValue: Fraction | null;
  // From the drums plugin's `set-drum`: every pitch plays this drum instead.
  drumForPitches: string | null;
  // From the drums plugin's `set-drum-volume`: a drum named here plays at this volume, not the note's.
  drumVolumes: Record<string, number>;
  // From the drums plugin's `map-pitch-to-drum`: a pitch named here, by its semitone, plays this drum from then on.
  drumOfPitch: Record<string, string>;
  // While `map-pitch-to-drum` runs its mouth, each pitch inside is mapped to this drum instead of played.
  mappingDrum: string | null;
  // From `set-instrument-volume`: an instrument named here plays at this volume, not the note's.
  instrumentVolumes: Record<string, number>;
  // From `set-pan`: -100 is all the way left, 0 the middle, 100 all the way right.
  pan: number;
  // How many notes this thread has built, which numbers each one for `music.notes`.
  notesBuilt: number;
  // While blocks run only to be counted or measured, as in `note-count` or `measure-semitones-inside`.
  isCounting: boolean;
  // While `measure-semitones-inside` or `measure-scalar-inside` runs its mouth, each pitch inside is written down here.
  measuredPitches: MeasuredPitch[] | null;
  // Notes inside a `tie` wait here, so pitches the notes share can be held before they are booked.
  tied: PlannedNote[] | null;
  beatHooks: BeatHook[];
  // While a beat hook's action runs in this thread: how far the thread's place is past the start of the note it runs on.
  // The action's own notes start no hook.
  pastHookedNote: Fraction | null;
  // From the rhythm, ornament and tone Holders. Each is only for the blocks inside its Holder.
  swing: Swing | null;
  // Of every `factor` notes inside `skip-notes`, only the first sounds; `count` counts the notes.
  skip: { factor: number; count: number } | null;
  neighbour: Neighbour | null;
  // `lastHz` is the first pitch of the last note inside the glide, which the next note slides from.
  glide: { length: Fraction; lastHz: number | null } | null;
  // Each pitch inside plays as this harmonic instead: 1 is twice its hertz, 2 three times, 0 the pitch itself.
  harmonic: number;
  // Inside timbre's `weighted-partials`, how loud each harmonic of a note is, 0 to 1, the note itself first; null outside.
  partials: number[] | null;
  effects: SoundEffect[];
  // Null follows the temperament setting.
  temperament: TemperamentChoice | null;
  // The pitch that pitch number 0 names, as a letter name: C4 until `set-pitch-number-offset`.
  pitchNumberZero: PitchValue;
  // Modes made by `define-mode`, by name.
  modes: Record<string, DefinedMode>;
  // While `define-mode` runs its mouth, the pitch numbers of the pitches inside are collected here instead of played.
  definingMode: number[] | null;
  // Chords made by `define-chord`, by name.
  chords: Record<string, ChordNote[]>;
  // While `define-chord` runs its mouth, the chord notes inside are collected here.
  definingChord: ChordNote[] | null;
  // Octaves added to every pitch from `set-octave` on, after its other changes.
  octaveShift: number;
  // The pitch changes of the Holders around this point, outermost first. The innermost changes a pitch first.
  pitchChanges: PitchChange[];
  // Each pitch also plays this many semitones away, from `semitone-interval`.
  semitoneIntervals: number[];
  // Each pitch also plays these chord notes above it, from `chord`.
  chordIntervals: ChordNote[];
  // Each note inside `arpeggio` plays once for each of these chord notes, in a row.
  arpeggio: ChordNote[];
  // Each pitch also plays at its hertz times each of these, from `ratio-interval`.
  ratioIntervals: number[];
  // Every pitch plays at its hertz times this, from `ratio-transpose`.
  ratio: number;
  pitchBeforeLast: PitchValue | null;
};

// The sound plugin starts every Play at full master volume.
const LOUDEST_MASTER_VOLUME = 100;

/** Music's memory for the whole run. */
export type MusicSharedMemory = {
  // A list of changes, so every thread that follows it gets a change at once.
  masterTempo: { at: number; bpm: number; source: TempoSource | null }[];
  // The last `set-master-volume`, which the `volume` block gives.
  masterVolume: number;
  // By each `on-every-beat` helper's thread id: the thread it reads the notes of, and the stack Mute and Solo follow.
  beatHelperOwners: Record<string, { thread: ThreadId; home: BlockId }>;
  // The music memory of the latest thread each stack ran as, kept once it ends, so it can still be read.
  playedByStack: Record<BlockId, MusicThreadMemory>;
  // A Mixer slider someone drags while this run plays, heard before it is saved. An export's own memory never has one.
  draggedSlider: MixSlider | null;
  // The same for the Groove tool's sliders.
  draggedGroove: Groove | null;
};

const memory: PluginMemory<MusicThreadMemory, MusicSharedMemory> = {
  thread: {
    wholeNotesPlayed: { top: 0, bottom: 1 },
    stretch: null,
    beat: { top: 1, bottom: 1 },
    bar: 1,
    pickup: { top: 0, bottom: 1 },
    tempo: null,
    tempoSource: null,
    meter: null,
    meterStart: null,
    key: null,
    movableDo: null,
    instrument: null,
    defaultInstrument: null,
    volume: DEFAULT_VOLUME,
    crescendo: 0,
    isAccented: false,
    vibrato: null,
    articulation: null,
    lengthFactor: { top: 1, bottom: 1 },
    dotCount: 0,
    intervals: [],
    building: null,
    lastPitch: null,
    lastHz: null,
    lastWrittenPitch: null,
    writtenBeforeLast: null,
    lastNotePitches: [],
    sounding: null,
    lastSounded: null,
    lastNoteValue: null,
    drumForPitches: null,
    drumVolumes: {},
    drumOfPitch: {},
    mappingDrum: null,
    instrumentVolumes: {},
    pan: 0,
    notesBuilt: 0,
    isCounting: false,
    measuredPitches: null,
    tied: null,
    beatHooks: [],
    pastHookedNote: null,
    swing: null,
    skip: null,
    neighbour: null,
    glide: null,
    harmonic: 0,
    partials: null,
    effects: [],
    temperament: null,
    pitchNumberZero: { name: 'C', octave: 4 },
    modes: {},
    definingMode: null,
    chords: {},
    definingChord: null,
    octaveShift: 0,
    pitchChanges: [],
    semitoneIntervals: [],
    chordIntervals: [],
    arpeggio: [],
    ratioIntervals: [],
    ratio: 1,
    pitchBeforeLast: null,
  },
  // Made fresh on every Play, so the master tempo goes back to the setting.
  shared: {
    masterTempo: [],
    masterVolume: LOUDEST_MASTER_VOLUME,
    beatHelperOwners: {},
    playedByStack: {},
    draggedSlider: null,
    draggedGroove: null,
  },
  copyFromStarter: [
    'tempo',
    'tempoSource',
    'meter',
    'key',
    'movableDo',
    'instrument',
    'defaultInstrument',
    'volume',
    'temperament',
    'modes',
    'chords',
    'pitchNumberZero',
  ],
  // The Status tool reads this one only in its Harmony row.
  showInStatus: ['sounding'],
  // The Status tool's columns, where each thread is in the music and how it sounds. One with a block that gives it is named after the block, so a Status tool holding the block shows it.
  // A tempo or instrument the thread did not set itself is the master tempo and the default instrument.
  statusFields: (thread, shared) => ({
    tempo: thread.tempo ?? shared.masterTempo.at(-1)?.bpm ?? null,
    'current-meter': thread.meter,
    key: thread.key,
    instrument: thread.instrument ?? thread.defaultInstrument,
    volume: thread.volume,
    'whole-notes-played': thread.wholeNotesPlayed,
    'beat-count': thread.beat,
    'bar-count': thread.bar,
    'current-pitch': thread.lastPitch,
  }),
};

export default memory;
