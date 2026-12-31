import type {
  BlockCtx,
  BlockId,
  Change,
  Fraction,
  MayPause,
  PlainValue,
  ProjectSlotValue,
  SentMessage,
  Signal,
  ThreadId,
} from '@rbs/plugin-api';

/** What a thread has played so far, as the turtle pitch number, turtle notes played and turtle note value blocks read it. */
export type PlayedSoFar = {
  // The last pitch played (sol 4 before any), as a pitch number from the asking thread's offset.
  pitchNumber: number;
  wholeNotesPlayed: Fraction;
  // As `note-value` gives it: the note being built, else the last note's value, else 0.
  noteValue: Fraction | number;
};

/** The `music` service: what other plugins' blocks ask of the note their thread is building. */
export type MusicService = {
  /** Adds a drum or sound effect, by instrument name, to the note this thread is building. Outside a note it plays as a 1/4 note and waits for it. */
  playDrum(ctx: BlockCtx, drum: string): MayPause<void>;
  /** From now on this thread plays each pitch as this drum, or as pitches again when undefined. Gives back the drum it replaced (`set-drum`). */
  setDrumForPitches(ctx: BlockCtx, drum: string | undefined): string | undefined;
  /** Runs the block's `do` mouth without playing it, and from then on this thread plays each pitch named there as this drum, by instrument name (`map-pitch-to-drum`). */
  mapPitchesToDrum(ctx: BlockCtx, drum: string): MayPause<Signal | undefined>;
  /** From now on this thread plays this drum, by instrument name, at this volume (0 to 100) instead of the note's volume (`set-drum-volume`). */
  setDrumVolume(ctx: BlockCtx, drum: string, volume: number): void;
  /** Runs the block's `do` mouth, where the weights given with `addPartial` replace each synth's own harmonics (timbre's `weighted-partials`). */
  playWithPartials(ctx: BlockCtx): MayPause<Signal | undefined>;
  /** Sets how loud the next harmonic is, 0 to 1, in the notes after it inside `playWithPartials`; the first is the note itself. Outside, it does nothing. */
  addPartial(ctx: BlockCtx, weight: number): void;
  /** What a running thread has played so far, for turtle's `get-value`. Undefined once that thread has ended. */
  readPlayed(ctx: BlockCtx, thread: ThreadId): PlayedSoFar | undefined;
  /** What the thread of this start stack has played, for ensemble's blocks: so far, or by its end once it has ended. Undefined if the stack hasn't run. */
  readPlayedByStack(ctx: BlockCtx, stack: BlockId): PlayedSoFar | undefined;
  /** Whether this thread is muted, or silent because another Start is soloed, so another plugin's sound can keep quiet too. */
  isSilent(ctx: BlockCtx): boolean;
  /** How loud this thread plays in the mix, 0 to 100: its stack's volume in the Mixer, scaled by the whole song's, or 0 while it is silent. Undefined when nothing turns it down. A plugin that books its own sound hands it on as `mixVolume`. */
  mixVolume(ctx: BlockCtx): number | undefined;
};

/** One Start stack as the Mixer shows it. */
export type MixedStack = {
  // The id of its Start block.
  stack: BlockId;
  // Its place among all the Starts, from 0, which is also its turtle's number.
  place: number;
  // The Start's own name, or empty text.
  name: string;
  // 0 to 100.
  volume: number;
  isMuted: boolean;
  isSoloed: boolean;
  // Muted, or left out because another Start is soloed.
  isSilent: boolean;
};

/** The `music.mixer` service: what the Mixer tool shows and changes. Each change is one edit step. `null` stands for the whole song. */
export type MusicMixerService = {
  /** Every Start stack that can make a sound, itself or in an action it names, in stack order. */
  listStacks(): MixedStack[];
  /** The whole song's volume, 0 to 100. */
  songVolume(): number;
  /** Plays a slider's volume at once in the program that plays, without saving it, while the slider is dragged. */
  dragVolume(stack: BlockId | null, volume: number): void;
  /** Saves a slider's volume in the project. */
  saveVolume(stack: BlockId | null, volume: number): void;
  /** Goes back to the saved volumes, when a drag ends without a new one. */
  cancelDrag(): void;
  /** Turns a Start's Mute on or off, as its block menu does. */
  toggleMute(stack: BlockId): void;
  /** Turns a Start's Solo on or off, as its block menu does. */
  toggleSolo(stack: BlockId): void;
  /** The stack whose sound this thread of the last Play makes, by the rule Mute follows. Undefined for a thread it doesn't know. */
  stackOf(thread: ThreadId): BlockId | undefined;
};

/** How the whole song is played, each 0 to 100: how far its off-beat notes swing, and how much each note strays as a person's do. 0 is exactly as written. */
export type Groove = { swing: number; humanTouch: number };

/** The `music.groove` service: what the Groove tool shows and changes. */
export type MusicGrooveService = {
  /** The groove saved in the project. */
  read(): Groove;
  /** Plays this groove from the next notes on in the program that plays, without saving it, while a slider is dragged. */
  drag(groove: Groove): void;
  /** Goes back to the saved groove, when a drag ends without a new one. */
  cancelDrag(): void;
  /** Saves the groove in the project, in one edit step. */
  save(groove: Groove): void;
};

/** One note as its hearers are told of it. */
export type HeardNote = {
  // The run time it starts to sound, and for how many seconds it sounds.
  start: number;
  length: number;
  // The hertz of each pitch that starts now. A pitch a tie holds on from the note before is left out.
  hertz: number[];
  // Each drum, sound effect or noise that starts now, by instrument name.
  drums: string[];
  // How loud its loudest sound starts, 0 to 100, in the mix. 0 when its stack is silent.
  volume: number;
};

/** Hears one note or drum hit, with the ctx of the block that played it. */
export type NoteHearer = (ctx: BlockCtx, note: HeardNote) => void;

/** When a move a block makes now happens: at once, across the note whose blocks are running, or between two notes that a tie or tuplet has yet to play. */
export type MoveTiming = 'at-once' | 'in-note' | 'between-notes';

/** Hears when the notes a thread builds play, sounding or not, so a move made inside one can take its time. */
export type NoteTimesHearer = {
  /** A note's blocks have run. Every move kept since the note before belongs to it, by this number. */
  noteBuilt(ctx: BlockCtx, note: number): void;
  /** The run times that note starts and ends. Inside a tie or tuplet they come once its mouth ends. */
  noteTimed(ctx: BlockCtx, note: number, start: number, end: number): void;
};

// Messages reach no listener in a headless render, so a plugin that books pictures for notes hears them here.
/** The `music.notes` service: hears each note as a thread plays it, in live play and in a headless render alike. */
export type MusicNotesService = {
  /** Calls `hear` for each note with a pitch or a drum, a silent stack's too, at the moment music books it. Gives back a function that stops it. */
  listen(hear: NoteHearer): () => void;
  /** When a move this thread's block makes now happens, as the notes around the block decide. */
  moveTiming(ctx: BlockCtx): MoveTiming;
  /** Tells this hearer about each note a thread builds: first that it is built, then its times. Gives back a function that stops it. */
  listenToTimes(hearer: NoteTimesHearer): () => void;
};

/** The `music.tempo` service: the tempo a tool's preview plays at, the master tempo. */
export type MusicTempoService = {
  /** The project's starting tempo, in quarter notes a minute: the tempo setting, 90 unless changed. */
  projectTempo(): number;
  /** How many seconds this many quarter notes last at the project's starting tempo. */
  secondsOf(quarterNotes: number): number;
  /** Whether music plays at this many quarter notes a minute: 30 to 1000. */
  isTempo: (bpm: number) => boolean;
};

/** The music settings a project starts with, before any block changes them: tempo in quarter notes a minute, meter, key, instrument by full name, and the hertz of A4. */
export type StartingMusic = {
  tempo: number;
  meter: { beatsPerBar: number; beatValue: Fraction };
  key: { tonic: string; mode: string };
  instrument: string;
  a4: number;
};

/** The `music.settings` service: the project's starting music settings, so sheet music and exports start where Play starts. */
export type MusicSettingsService = {
  /** The project's settings, else the preset's, else music's defaults, each checked as music checks it. */
  startingMusic(): StartingMusic;
};

/** One `music.notePlayed` message: a note a thread played, sounding or not. A field that may be missing is sent only when it says something (README, Messages it sends). */
export type NotePlayed = {
  thread: ThreadId;
  // The words for each pitch, like `fa♯ 4`, `E 5 +2¢` or `440 Hz`. Each list about pitches or drums is in the same order.
  pitches: string[];
  // By instrument name, like `drums.snare`.
  drums: string[];
  instrument: string;
  // In seconds of run time.
  start: number;
  length: number;
  // In whole notes, as text like `3/8`.
  wholeNotesPlayed: string;
  noteValue: string;
  articulation?: 'staccato' | 'slur';
  hairpin?: 'crescendo' | 'decrescendo';
  isAccented?: boolean;
  block: BlockId;
  pitchBlocks: BlockId[];
  drumBlocks: BlockId[];
  hz: number[];
  heldHz?: number[];
  tiedPitchBlocks?: BlockId[][];
  heldFromBlocks?: BlockId[][];
  // Null when the blocks around don't raise every pitch by the same semitones.
  noteShift?: number | null;
  pitchShifts?: (number | null)[];
  heardStart?: number;
  heardLength?: number;
  writtenVolume?: number;
  isSilent?: boolean;
};

/** A `music.notePlayed` message as it arrives: its fields by name, each value still to be checked. */
export type ReceivedNotePlayed = { [Field in keyof NotePlayed]?: PlainValue };

/** One bar a thread played: its number as sheet music counts it, when it starts and how long it is in seconds of run time, and its beats. */
export type PlayedBar = { number: number; at: number; seconds: number; beats: number };

/** The `music.bars` service: where the bars of a headless render fall, so each tool counts them the same way. */
export type MusicBarsService = {
  /** The bars of one thread, from the song's start to `endAt`, from its `music.notePlayed` and `music.meterChanged` messages in the order they were sent. `pickup` is the length of the short bar before bar 1. Empty when it played no note. */
  readBars(
    messages: readonly SentMessage[],
    song: { pickup: Fraction | undefined; endAt: number },
  ): PlayedBar[];
};

/** The `music.pitches` service: how a tool reads the pitches saved in its blocks, so each tool reads them the same way. */
export type MusicPitchesService = {
  /** The pitch a pitch slot saves, like `{ name: 'sol', octave: 4 }`, its name as it is saved. Undefined for anything else, like a plugged block, which needs a run to work out. */
  readPitch(slot: ProjectSlotValue | undefined): { name: string; octave: number } | undefined;
  /** Semitones above C0 of a pitch as a pitch slot saves it, like `{ name: 'sol', octave: 4 }`, `fa#` or `Bb`, with solfège as fixed do. Undefined when the name isn't a pitch. */
  semitonesOf(pitch: { name: string; octave: number }): number | undefined;
  /** How many hertz a pitch this many semitones above C0 sounds at, in equal temperament with A4 at 440 Hz, as tools preview. */
  hertzOfSemitones(semitones: number): number;
  /** How many hertz a saved pitch sounds at, as tools preview. Undefined when the name isn't a pitch. */
  hertzOf(pitch: { name: string; octave: number }): number | undefined;
};

/** The `music.key` service: the notes of the project's key and mode, so a tool's rows follow the key settings. */
export type MusicKeyService = {
  /** The first `count` notes of the project's key and mode, going up from its tonic in octave 4, named in fixed-do solfège as a pitch slot saves them, like `{ name: 'fa#', octave: 4 }`. */
  scaleNotes(count: number): { name: string; octave: number }[];
  /** A pitch this many semitones above C0 in solfège as a pitch slot saves it, spelled for a key like `{ tonic: 'D', mode: 'minor' }`: F♯ major has mi♯, D minor do♯. */
  spellPitch(
    semitones: number,
    key: { tonic: string; mode: string },
  ): { name: string; octave: number };
  /** A pitch this many semitones above C0 in letters, spelled for the project's key and mode, like `{ name: 'Bb', octave: 4 }` in F major. Letters sound the same with movable do on or off, so a tool's blocks play what it previewed. */
  spellInProjectKey(semitones: number): { name: string; octave: number };
  /** The words a tool shows for a pitch this many semitones above C0: spelled as `spellInProjectKey` writes it, in the person's pitch-names setting, like `B♭ 4`, `ti♭ 4` or `ni♭ 4` in F major. */
  pitchWordsInProjectKey(semitones: number): string;
  /** Calls `redraw` after each project change, so an open tool can spell its pitches again. Returns a function that stops it. */
  listenToKeyChanges: (redraw: () => void) => () => void;
  /** How the project's key spells pitches now, as one text: a tool draws its pitch names again when it changes. */
  spellingNow: () => string;
};

/** The `music.words` service: shows a pitch a tool spelled itself in the person's pitch names, and names modes. */
export type MusicWordsService = {
  /** The words for a pitch spelled as a pitch slot saves it, like `{ name: 'Bb', octave: 4 }`, in the pitch-names setting: `B♭ 4`, `ti♭ 4` or `ni♭ 4`. */
  pitchWords(pitch: { name: string; octave: number }): string;
  /** The words for a mode by music's name, like `harmonic minor` for `harmonic-minor`, as `set-key` shows it. */
  modeWords(mode: string): string;
};

/** A mode by music's name, like `dorian`, and the semitones above its tonic of each of its notes. */
export type NamedMode = { name: string; semitones: readonly number[] };

/** A mode by music's name and the steps above its tonic of each of its notes, in an octave of `stepsPerOctave` equal steps (12 is semitones). */
export type ModeInSteps = { name: string; steps: readonly number[]; stepsPerOctave: number };

/** One of music's equal temperaments, like `equal-19`, and its steps to the octave. */
export type EqualTemperament = { temperament: string; stepsPerOctave: number };

/** The `music.modes` service: the list of modes, so a tool shows the same modes `set-key` knows. */
export type MusicModesService = {
  /** Every mode a key can use, in the order of the mode picker, other names for the same mode included. */
  listModes(): NamedMode[];
  /** The same modes in an octave of this many equal steps, each note counted by fifths as `set-key` plays it in that temperament: in 19 steps major is 0 3 6 8 11 14 17. */
  listModesInSteps(stepsPerOctave: number): ModeInSteps[];
  /** Music's equal temperaments, fewest steps first, so a tool knows which step counts a `define-mode` can play in. */
  listEqualTemperaments(): EqualTemperament[];
  /** The same modes in one of music's temperaments, like `just` or `meantone-third`: in a tuning of more than 12 named notes each note finds its own name's step, so C♯ is not D♭. */
  listModesInTemperament(temperament: string): ModeInSteps[];
  /** The letter names of each step of a tuning that is not equal, as a pitch slot saves them, like `Db`. Undefined for the equal ones. */
  stepNames(temperament: string): readonly string[] | undefined;
};

/** The `music.tuning` service: what a tool reads and changes of the project's temperaments. */
export type MusicTuningService = {
  /** Music's temperament names, in the order `set-temperament` lists them, the custom one last. */
  temperamentNames(): readonly string[];
  /** The names of the project's named custom temperaments, in the order they were made. */
  namedTemperaments(): readonly string[];
  /** A built-in temperament's step ratios as fractions, like `3/2`, when every step is one: just and Pythagorean. Undefined for the others. */
  writtenRatiosOf(name: string): readonly string[] | undefined;
  /** The step ratios above the base pitch of a temperament by music's name or a named one's. Undefined for an unknown name. */
  ratiosOf(name: string): readonly number[] | undefined;
  /** The custom temperament, or a named one by its name, as people write it. Any other name gives the custom one. */
  customTemperament(name: string): CustomTemperament;
  /** The changes that set `custom` or a named temperament to this, for the tool's own edit step. Undefined when it breaks the rules: 1/1 first, each ratio bigger than the last, all below the octave, which is above 1/1. */
  customTemperamentChanges(name: string, custom: CustomTemperament): Change[] | undefined;
  /** The changes that add a named temperament. Undefined when the name is empty, taken or one of music's own, or the ratios break the rules. */
  newTemperamentChanges(name: string, custom: CustomTemperament): Change[] | undefined;
  /** The changes that give a named temperament a new name. Undefined when there is none by that name or the new name can't be used. */
  renameTemperamentChanges(name: string, newName: string): Change[] | undefined;
  /** The hertz music plays a temperament's base pitch at, like `{ name: 'C', octave: 4 }`, with the project's A4 setting: 264 for C4 in just intonation. */
  baseHertz(name: string, base: { name: string; octave: number }): number;
};

/** The custom temperament as people write it: one ratio per step, like `1/1` or `1.0595`, and the ratio it repeats at, the octave space, like `2/1`. */
export type CustomTemperament = { ratios: readonly string[]; octave: string };
