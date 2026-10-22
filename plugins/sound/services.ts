/** The Tone.js sounds an instrument can be made from. None of them needs an audio worklet (07 §9.3). */
export type SynthName =
  | 'sine'
  | 'square'
  | 'triangle'
  | 'sawtooth'
  | 'am'
  | 'fm'
  | 'duo'
  | 'membrane'
  | 'metal'
  // A short burst of noise, like a snare's rattle.
  | 'noise'
  // Noise that lasts the whole length of the sound, for the `play-noise` block (11 §5.6).
  | 'white-noise'
  | 'pink-noise'
  | 'brown-noise';

/** Where an instrument's sound comes from (07 §9.1, §10.3). */
export type InstrumentSource =
  // A recording of one note at `hz`, shifted to play any pitch. It loads only when a project uses it.
  | { kind: 'sample'; url: string; hz: number }
  // A sound Tone.js makes. A hit plays it at `hz`, for sounds with no pitch of their own, like drums.
  | { kind: 'synth'; synth: SynthName; hz: number };

/** An effect on one note. Rates are wobbles a second; `depth`, `amount` and `delayMs` follow v3's chorus, tremolo and distortion blocks (07 §9.1). */
export type SoundEffect =
  | { kind: 'tremolo'; rateHz: number; depth: number }
  | { kind: 'chorus'; rateHz: number; delayMs: number; depth: number }
  | { kind: 'phaser'; rateHz: number; octaves: number; baseHz: number }
  | { kind: 'distortion'; amount: number };

/** A sound with a pitch, booked at an exact run time (07 §9.1). */
export type NoteBooking = {
  // One thread's line into the sound system. Voice stealing looks here first (07 §12.1).
  channel: string;
  // An instrument's full name, like `sound.piano`.
  instrument: string;
  hz: number;
  at: number;
  // In seconds. A sound shorter than about 10 ms sounds for 10 ms (07 §12.1).
  length: number;
  // 0 to 100, the same numbers the volume blocks use.
  volume: number;
  // `depth` is 0 to 100; `rateHz` is how many wobbles a second.
  vibrato?: { depth: number; rateHz: number };
  // `depth` and `amount` are 0 to 100. Effects apply in this order.
  effects?: SoundEffect[];
  // The note starts at `fromHz` and slides to `hz` over `seconds`.
  glide?: { fromHz: number; seconds: number };
  // -100 is all the way left, 0 the middle, 100 all the way right.
  pan?: number;
};

/** A sound with no pitch of its own, like a drum or a dog's bark, booked at an exact run time (07 §9.1). */
export type HitBooking = {
  channel: string;
  instrument: string;
  at: number;
  length: number;
  volume: number;
  // -100 is all the way left, 0 the middle, 100 all the way right.
  pan?: number;
};

/** What loading found. A failed instrument falls back to a simple synth, so the music still plays (07 §10.3). */
export type LoadReport = { failed: string[] };

/** The `sound` service: "play this sound at this time". Every `at` is a run time (07 §9). */
export type SoundService = {
  /** Adds an instrument by full name, like `sound.piano` or `drums.kick`. Nothing loads until it is needed. */
  registerInstrument(name: string, source: InstrumentSource): void;
  /** Every instrument added so far, in the order they were added, for the instrument and drum pickers. */
  listInstruments(): string[];
  /** Gets these instruments ready, for a `prepare` hook. An unknown name falls back to a simple synth (07 §10). */
  load(instruments: readonly string[]): Promise<LoadReport>;
  /** Books a note. A time already past plays at once, never earlier (07 §4.3). */
  play(note: NoteBooking): void;
  /** Books a hit of a sound with no pitch, at the instrument's own `hz`. */
  hit(hit: HitBooking): void;
  /** Plays a preview right now, outside any run, for pickers. */
  playNow(note: Omit<NoteBooking, 'at'>): void;
  /** Plays a preview hit right now, outside any run, for pickers. */
  hitNow(hit: Omit<HitBooking, 'at'>): void;
  /** Sets the volume of everything, 0 to 100, from this run time on (11 §5.5). */
  setMasterVolume(volume: number, at: number): void;
  /** Fades out every sound in about 30 ms and cancels everything booked (07 §12.3). */
  silence(): void;
};
