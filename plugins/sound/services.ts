import type { Booking, ThreadId } from '@rbs/plugin-api';

/** The Tone.js sounds an instrument can be made from. None of them needs an audio worklet. */
export type SynthName =
  | 'sine'
  | 'square'
  | 'triangle'
  | 'sawtooth'
  | 'am'
  | 'fm'
  | 'duo'
  // The electronic synth: an AM synth with Tone's own settings.
  | 'electronic'
  // Noise that lasts the whole length of the sound, for the `play-noise` block.
  | 'white-noise'
  | 'pink-noise'
  | 'brown-noise';

/** A designed synth's wave, as on the oscillator block. */
export type Wave = 'sine' | 'square' | 'triangle' | 'sawtooth';

/** A designed synth's filter kind, as on the filter block (Tone's own filter kinds). */
export type FilterKind =
  'highpass' | 'lowpass' | 'bandpass' | 'highshelf' | 'lowshelf' | 'notch' | 'allpass' | 'peaking';

/** An instrument made in the Timbre tool: which synth, its harmonics, envelope, filters and effects. */
export type SynthDesign = {
  synth:
    // `partialCount` is how many harmonics of the wave sound; 0 plays the whole wave.
    | { kind: 'oscillator'; wave: Wave; partialCount: number }
    // `harmonicity` is how many times faster the changing wave is than the note.
    | { kind: 'am'; harmonicity: number }
    | { kind: 'fm'; modulationIndex: number; harmonicity: number }
    // `depth` is 0 to 100; `rateHz` is how many wobbles a second.
    | { kind: 'duo'; vibrato: { depth: number; rateHz: number } };
  // How loud each harmonic is, 0 to 1, the note itself first. Empty keeps the synth's own wave.
  partials: number[];
  // Times in seconds, `sustain` 0 to 1.
  envelope: { attack: number; decay: number; sustain: number; release: number };
  // The note plays through each filter in turn. `rolloff` is in decibels per octave.
  filters: { kind: FilterKind; rolloff: -12 | -24 | -48 | -96; hz: number }[];
  // Every note of the instrument plays through these, before any effects of its own.
  effects: SoundEffect[];
  // Used when the note has no vibrato of its own. `depth` is 0 to 100.
  vibrato?: { depth: number; rateHz: number };
};

/** One recorded note of an instrument: its file, and the note it was recorded at, like `C4` or `F#5`. */
export type Recording = {
  url: string;
  note: string;
  // Plays it this many cents higher at every pitch, as the Sampler's cents slider tunes a sample.
  cents?: number;
};

// `defaultVolume` is how loud volume 50 sounds, out of 100. It is 50 when left out.
/** Where an instrument's sound comes from. Files load only when a project uses them. */
export type InstrumentSource =
  // Recorded notes, shifted to play any pitch. Each pitch plays the nearest recording.
  | { kind: 'sample'; recordings: Recording[]; defaultVolume?: number }
  // A recording with no pitch of its own, like a drum. It always plays as recorded, to its end.
  | { kind: 'unpitched-sample'; url: string; defaultVolume?: number }
  // A sound Tone.js makes. A hit plays it at `hz`.
  | { kind: 'synth'; synth: SynthName; hz: number; defaultVolume?: number }
  // A synth designed with the Timbre tool. A hit plays middle C.
  | { kind: 'designed-synth'; design: SynthDesign; defaultVolume?: number };

/** An effect on one note. Rates are wobbles a second; `depth`, `amount` and `delayMs` follow the chorus, tremolo and distortion blocks. */
export type SoundEffect =
  | { kind: 'tremolo'; rateHz: number; depth: number }
  | { kind: 'chorus'; rateHz: number; delayMs: number; depth: number }
  | { kind: 'phaser'; rateHz: number; octaves: number; baseHz: number }
  | { kind: 'distortion'; amount: number };

/** A sound with a pitch, booked at an exact run time. */
export type NoteBooking = {
  // One thread's line into the sound system. Voice stealing looks here first.
  // It starts with the thread's id and a slash, like `3/sound.piano`, so the Oscilloscope can show each thread.
  channel: string;
  // An instrument's full name, like `sound.piano`.
  instrument: string;
  hz: number;
  at: number;
  // In seconds. A sound shorter than about 10 ms sounds for 10 ms.
  length: number;
  // 0 to 100, the same numbers the volume blocks use.
  volume: number;
  // Inside a crescendo, the note swells (or fades) from `volume` to this over its length.
  endVolume?: number;
  // `depth` is 0 to 100; `rateHz` is how many wobbles a second.
  vibrato?: { depth: number; rateHz: number };
  // `depth` and `amount` are 0 to 100. Effects apply in this order.
  effects?: SoundEffect[];
  // How loud each harmonic is, 0 to 1, the note itself first, in place of a synth's own. A recording keeps its own.
  partials?: number[];
  // The note starts at `fromHz` and slides to `hz` over `seconds`.
  glide?: { fromHz: number; seconds: number };
  // -100 is all the way left, 0 the middle, 100 all the way right.
  pan?: number;
  // How loud the whole thread plays in the mix, 0 to 100, on top of its volumes. 100 when left out.
  mixVolume?: number;
};

/** A sound with no pitch of its own, like a drum or a dog's bark, booked at an exact run time. */
export type HitBooking = {
  channel: string;
  instrument: string;
  at: number;
  length: number;
  volume: number;
  // -100 is all the way left, 0 the middle, 100 all the way right.
  pan?: number;
  // As on a note.
  mixVolume?: number;
};

/** One step of a tool's preview: the notes and hits that start together, and how many seconds until the next step starts. */
export type PreviewStep = {
  seconds: number;
  notes: Omit<NoteBooking, 'at'>[];
  hits: Omit<HitBooking, 'at'>[];
};

/** What loading found. A failed instrument falls back to a simple synth, so the music still plays. */
export type LoadReport = { failed: string[] };

/** The `sound` service: "play this sound at this time". Every `at` is a run time. */
export type SoundService = {
  /** Adds an instrument by full name, like `sound.piano` or `drums.kick`. Nothing loads until it is needed. */
  registerInstrument(name: string, source: InstrumentSource): void;
  /** Every instrument added so far, in the order they were added, for the instrument and drum pickers. */
  listInstruments(): string[];
  /** The instruments that play a tune, for the instrument picker: no drum or effect recordings, and no noises. */
  listTunedInstruments(): string[];
  /** Gets these instruments ready, for a `prepare` hook. An unknown name falls back to a simple synth. */
  load(instruments: readonly string[]): Promise<LoadReport>;
  /** Books a note. A time already past plays at once, never earlier. */
  play(note: NoteBooking): void;
  /** Books a hit of a sound with no pitch, at the instrument's own `hz`. */
  hit(hit: HitBooking): void;
  /** Plays a preview right now, outside any run, for pickers. */
  playNow(note: Omit<NoteBooking, 'at'>): void;
  /** Plays a preview hit right now, outside any run, for pickers. */
  hitNow(hit: Omit<HitBooking, 'at'>): void;
  /** Starts a preview right now that sounds until `releaseNow` lets go of its channel, like a key held down. */
  holdNow(note: Omit<NoteBooking, 'at' | 'length'>): void;
  /** Slides the previews held on this channel from their pitch now to this one, in a moment, so a dragged pitch glides without steps. */
  bendNow(channel: string, hz: number): void;
  /** Fades out every preview on this channel that sounds now, like a key let go. */
  releaseNow(channel: string): void;
  /** Plays a tool's preview outside any run: the steps one after another, booked on the sound clock, telling `showStep` each step's place as it sounds, then undefined after the last. With `nextSteps` it goes on until stopped: each time the steps run out, those it gives follow without a gap, and their places count on. Load the instruments of later steps first. Gives back a stop, which cancels the steps still to come. */
  playPreview(
    steps: readonly PreviewStep[],
    showStep: (step: number | undefined) => void,
    nextSteps?: () => readonly PreviewStep[],
  ): () => void;
  /** Fades out every voice of this instrument that sounds at run time `at`. A voice booked to start later still plays. */
  stopInstrument(instrument: string, at: number): void;
  /** Sets the volume of everything, 0 to 100, from this run time on. */
  setMasterVolume(volume: number, at: number): void;
  /** Fades out every sound in about 30 ms and cancels everything booked. */
  silence(): void;
};

/** The `sound.clock` service: sounds booked ahead outside any run, for a tool that keeps time with a person playing. Every time is in seconds on the sound clock. */
export type SoundClockService = {
  /** Turns sound on, after a click. Resolves to false when the browser gives no sound. */
  turnOn(): Promise<boolean>;
  /** The time a sound booked now gets. */
  now(): number;
  /** How long after its booked time a sound is heard, so what is heard now was booked for `now() - outputDelay()`. */
  outputDelay(): number;
  /** Books these sounds to start together at this time, or at once when it is past. Load their instruments first. */
  book(sounds: Omit<PreviewStep, 'seconds'>, at: number): void;
  /** Cancels what is booked on these channels and hasn't started. A sound already started plays on. */
  cancelBooked(channels: readonly string[]): void;
};

/** An instrument's General MIDI programs, counted from 0: the one a file gets, and those that read back as this instrument. Instruments may write the same program, but only one reads it. */
export type InstrumentPrograms = { writes: number; reads: number[] };

/** The `sound.names` service: the words for each instrument, and how MIDI files write it. */
export type SoundNamesService = {
  /** An instrument's name in the language shown, by its full name: `sound.flute` gives "flute". Another plugin's instrument comes back by its full name. */
  nameOf(instrument: string): string;
  /** The sound plugin's own instruments, by full name, each with its General MIDI programs, for the score plugin. */
  listPrograms(): readonly { instrument: string; midi: InstrumentPrograms }[];
};

/** What the sound plugin records in a headless render instead of playing, by booking name. */
export type SoundBookings = {
  'sound.note': NoteBooking;
  'sound.hit': HitBooking;
  // 0 to 100, from this run time on.
  'sound.masterVolume': { volume: number };
  'sound.stopInstrument': { instrument: string };
};

/** Sound made offline: one list of samples per channel, left then right, each from -1 to 1. */
export type RenderedSound = { sampleRate: number; channels: Float32Array[] };

/** The `sound.render` service: turns a render's bookings into sound, faster than real time, with the same instruments as live play. */
export type SoundRenderService = {
  /** Loads every instrument the bookings name, plays them into an offline audio graph `seconds` long, and gives back the samples. Other bookings are skipped. */
  renderOffline(
    bookings: readonly Booking[],
    seconds: number,
    sampleRate: number,
  ): Promise<RenderedSound>;
};

/** One thread's latest sound: samples from -1 to 1, oldest first. All 0 while it plays nothing. */
export type ThreadWave = { thread: ThreadId; wave: Float32Array };

/** The `sound.scope` service: the shape of each thread's sound now, for the Oscilloscope tool. */
export type SoundScopeService = {
  /** One wave for each thread that has made a sound, in the order they first sounded: one per turtle. */
  readWaves(): ThreadWave[];
};

/** The `sound.mix` service: moves threads in the mix while they sound. */
export type SoundMixService = {
  /** Slides each thread that has sounded to its mix volume, 0 to 100, in a moment, so a note held on follows it too. A thread's next booking brings its own `mixVolume`. */
  moveThreads(mixVolumeOf: (thread: ThreadId) => number): void;
};

/** The sound going to the speakers as a stream, and how to stop sending it there. */
export type CapturedSound = { stream: MediaStream; release(): void };

/** The `sound.output` service: the sound of a run as a stream, for a live recording of the stage. */
export type SoundOutputService = {
  /** Starts sending the sound to the speakers into a new stream too. Call `release` when the recording ends. */
  captureStream(): CapturedSound;
};

/** What the microphone hears now. All 0 while it is closed, refused, or in a headless render. */
export type MicReading = {
  // 0 to 100.
  loudness: number;
  hz: number;
};

/** A short recording from the microphone: its file's bytes and type, like `audio/webm`. */
export type RecordedClip = { bytes: Uint8Array; type: string };

/** What a followed voice sounds like at one moment, for a tool that turns singing into notes. */
export type VoiceMoment = {
  // Seconds since following began.
  at: number;
  // How loud: the wave's root mean square, 0 to 1.
  level: number;
  // The pitch, or 0 when it has none, like a breath.
  hz: number;
};

/** Why a voice can't be followed: the user said no, there is no microphone, or something else keeps it busy. */
export type VoiceProblem = 'refused' | 'missing' | 'busy';

/** Who follows a voice: `hear` gets each new moment, 0.02 seconds apart, and `ended` tells that the microphone was unplugged or turned off. */
export type VoiceListener = {
  hear(moments: readonly VoiceMoment[]): void;
  ended(): void;
};

/** A voice being followed, until `stop` lets go of the microphone; or the problem that kept it from starting. */
export type FollowedVoice = { stop: () => void } | { problem: VoiceProblem };

/** The `sound.singing` service: follows someone who sings, hums or whistles, for a tool that writes the notes down. */
export type SoundSingingService = {
  /** Asks for the microphone, after a click, and follows the voice until `stop`. It has a stream of its own, without the browser's noise filter, which takes a steady hum for noise. */
  follow(listener: VoiceListener): Promise<FollowedVoice>;
};

/** The `sound.mic` service: the one microphone, shared by the mic blocks, the tuner and the Sampler. */
export type SoundMicService = {
  /** Asks for the microphone, after a click like Play. Resolves to false if the user says no, there is none, or the browser can't listen to it. Close it once for each open, refused or not. */
  open(): Promise<boolean>;
  /** What it hears at this moment. */
  read(): MicReading;
  /** Lets go of the microphone, once every part that opened it has closed it. Turning the plugin off lets go at once. */
  close(): void;
  /** Starts recording a clip, after a click. Resolves to false if the user says no, there is no microphone, or the browser can't record it. */
  startRecording(): Promise<boolean>;
  /** Stops recording, lets go of the microphone, and gives back the clip. Undefined when nothing was recording. */
  stopRecording(): Promise<RecordedClip | undefined>;
};

/** The `sound.pitch` service: finds the pitch a sound file was recorded at, for the Sampler's tuner. */
export type SoundPitchService = {
  /** The file's main pitch in hertz, read from its loudest part. Undefined when it has no clear pitch; fails if it isn't a sound file. */
  findPitch(bytes: Uint8Array): Promise<number | undefined>;
};
