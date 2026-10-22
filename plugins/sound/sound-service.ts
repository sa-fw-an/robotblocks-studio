import type { EngineApi, TimeApi } from '@rbs/plugin-api';
import { FALLBACK_SYNTH, MIDDLE_C_HZ } from './instruments';
import type { InstrumentSource, LoadReport, SoundService, SynthName } from './services';
import type { SoundOutput, VoiceRequest } from './sound-output';
import { forgetFinished, pickVoiceToSteal, soundingDuring, VOICE_LIMIT } from './voices';
import type { Voice } from './voices';

// The fade is short enough to be silent within about 50 ms of pressing Stop (07 §12.3).
const STOP_FADE_SECONDS = 0.03;
const SHORTEST_SECONDS = 0.01; // 07 §12.1
export const LOUDEST_VOLUME = 100;

/** The `sound` service, plus what the plugin's own run hooks need. */
export type FullSoundService = SoundService & {
  // Resolves once the last Stop's fade has ended, so a new run never starts during it (07 §12.3).
  untilQuiet(): Promise<void>;
};

// What a loaded instrument plays: a synth, and the pitch a hit plays at.
type Playable = { synth: SynthName; hz: number };

const FALLBACK: Playable = { synth: FALLBACK_SYNTH, hz: MIDDLE_C_HZ };

// One booking, with run time `at`, once its instrument is known.
type Sound = Omit<VoiceRequest, 'loudness'> & { channel: string; volume: number };
type Untimed<Booking> = Omit<Booking, 'at'>;

type SoundState = {
  time: TimeApi;
  engine: EngineApi;
  output: SoundOutput;
  registered: Map<string, InstrumentSource>;
  loaded: Map<string, Playable>;
  voices: Voice[];
  // How many instruments are loading mid-run. Until none are, bookings wait in `waiting`.
  loadsMidRun: number;
  waiting: (() => void)[];
  quiet: Promise<void>;
};

// Volumes come from other plugins' blocks, so they are kept inside 0 to 100 here.
function toLoudness(volume: number): number {
  return Math.min(Math.max(volume, 0), LOUDEST_VOLUME) / LOUDEST_VOLUME;
}

// Sample files are not built yet (07 §18), so a sample falls back like a missing file (07 §10.3).
function playableFor(source: InstrumentSource | undefined): Playable | undefined {
  if (source?.kind !== 'synth') return undefined;
  return { synth: source.synth, hz: source.hz };
}

function load(state: SoundState, instruments: readonly string[]): Promise<LoadReport> {
  const failed: string[] = [];
  for (const instrument of new Set(instruments)) {
    if (state.loaded.has(instrument)) continue;
    const playable = playableFor(state.registered.get(instrument));
    if (playable === undefined) failed.push(instrument);
    state.loaded.set(instrument, playable ?? FALLBACK);
  }
  return Promise.resolve({ failed });
}

function makeRoom(state: SoundState, channel: string, start: number, end: number): void {
  state.voices = forgetFinished(state.voices, state.time.now());
  const sounding = soundingDuring(state.voices, start, end);
  if (sounding.length < VOICE_LIMIT) return;
  const stolen = pickVoiceToSteal(sounding, channel, start);
  if (stolen === undefined) return;
  state.output.stopVoice(stolen.id, Math.max(stolen.start, start));
  state.voices = state.voices.filter((voice) => voice !== stolen);
}

// `start` is a clock time.
function bookAt(state: SoundState, { channel, volume, ...sound }: Untimed<Sound>, start: number) {
  const length = Math.max(sound.length, SHORTEST_SECONDS);
  makeRoom(state, channel, start, start + length);
  const loudness = toLoudness(volume);
  const id = state.output.startVoice({ ...sound, at: start, length, loudness });
  state.voices.push({ id, channel, start, end: start + length });
}

function bookNow(state: SoundState, { at, ...sound }: Sound): void {
  // A booking that is already late plays now, never in the past (07 §4.3).
  bookAt(state, sound, Math.max(state.time.toClockTime(at), state.time.now()));
}

// A preview plays at once, outside any run, so nothing is held while it loads (08 §11.1).
function preview(
  state: SoundState,
  instrument: string,
  makeSound: (playable: Playable) => Untimed<Sound>,
): void {
  void load(state, [instrument]).then(() => {
    bookAt(state, makeSound(state.loaded.get(instrument) ?? FALLBACK), state.time.now());
  });
}

// An instrument the scan before Play couldn't see loads now, while the whole run waits (07 §10.2).
function loadMidRun(state: SoundState, instrument: string): void {
  state.loadsMidRun += 1;
  void state.engine.holdRunUntil(load(state, [instrument])).then(() => {
    state.loadsMidRun -= 1;
    if (state.loadsMidRun > 0) return;
    const waiting = state.waiting;
    state.waiting = [];
    for (const bookWaiting of waiting) bookWaiting();
  });
}

function book(
  state: SoundState,
  instrument: string,
  makeSound: (playable: Playable) => Sound,
): void {
  if (!state.loaded.has(instrument)) loadMidRun(state, instrument);
  const bookLoaded = (): void => {
    bookNow(state, makeSound(state.loaded.get(instrument) ?? FALLBACK));
  };
  // Every booking waits while something loads, so all of them move with the held run.
  if (state.loadsMidRun > 0) state.waiting.push(bookLoaded);
  else bookLoaded();
}

function makeState(time: TimeApi, engine: EngineApi, output: SoundOutput): SoundState {
  return {
    time,
    engine,
    output,
    registered: new Map(),
    loaded: new Map(),
    voices: [],
    loadsMidRun: 0,
    waiting: [],
    quiet: Promise.resolve(),
  };
}

export function makeSoundService(
  time: TimeApi,
  engine: EngineApi,
  output: SoundOutput,
): FullSoundService {
  const state = makeState(time, engine, output);
  return {
    registerInstrument(name, source) {
      state.registered.set(name, source);
      state.loaded.delete(name);
    },
    listInstruments: () => [...state.registered.keys()],
    load: (instruments) => load(state, instruments),
    play({ instrument, hz, vibrato, ...note }) {
      book(state, instrument, ({ synth }) => ({ ...note, synth, hz, vibrato }));
    },
    hit({ instrument, ...hit }) {
      book(state, instrument, ({ synth, hz }) => ({ ...hit, synth, hz }));
    },
    playNow({ instrument, hz, vibrato, ...note }) {
      preview(state, instrument, ({ synth }) => ({ ...note, synth, hz, vibrato }));
    },
    hitNow({ instrument, ...hit }) {
      preview(state, instrument, ({ synth, hz }) => ({ ...hit, synth, hz }));
    },
    setMasterVolume(volume, at) {
      output.setMasterVolume(toLoudness(volume), Math.max(time.toClockTime(at), time.now()));
    },
    silence() {
      state.voices = [];
      state.waiting = [];
      state.quiet = output.silence(STOP_FADE_SECONDS);
    },
    untilQuiet: () => state.quiet,
  };
}
