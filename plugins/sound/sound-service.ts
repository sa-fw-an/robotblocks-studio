import type { EngineApi, TimeApi } from '@rbs/plugin-api';
import { FALLBACK_SYNTH, MIDDLE_C_HZ } from './instruments';
import { pickRecording } from './recordings';
import type {
  HitBooking,
  InstrumentSource,
  LoadReport,
  NoteBooking,
  SoundService,
  SynthName,
} from './services';
import type { SoundOutput, VoiceRequest, VoiceSound } from './sound-output';
import {
  fadingOnChannel,
  forgetFinished,
  isSingleVoice,
  pickVoiceToSteal,
  soundingDuring,
  voicesOfAt,
  VOICE_LIMIT,
} from './voices';
import type { Voice } from './voices';

// The fade is short enough to be silent within about 50 ms of pressing Stop (07 §12.3).
const STOP_FADE_SECONDS = 0.03;
const SHORTEST_SECONDS = 0.01; // 07 §12.1
export const LOUDEST_VOLUME = 100;
const MIDDLE_VOLUME = 50;

/** The `sound` service, plus what the plugin's own run hooks need. */
export type FullSoundService = SoundService & {
  // Resolves once the last Stop's fade has ended, so a new run never starts during it (07 §12.3).
  untilQuiet(): Promise<void>;
  // Every instrument added so far and where its sound comes from, so an offline render plays the same (07 §13.2).
  instrumentSources(): Map<string, InstrumentSource>;
};

// Only these parts of the clock and the engine are used, so an offline render can hand in its own (07 §13.2).
type SoundTime = Pick<TimeApi, 'now' | 'toClockTime'>;
type SoundEngine = Pick<EngineApi, 'isRendering' | 'record' | 'holdRunUntil'>;

const FALLBACK: InstrumentSource = { kind: 'synth', synth: FALLBACK_SYNTH, hz: MIDDLE_C_HZ };

// One booking, with run time `at`, once its instrument is known.
type Sound = Omit<VoiceRequest, 'loudness' | 'endLoudness'> & {
  instrument: string;
  volume: number;
  endVolume?: number;
  defaultVolume?: number;
};
type Untimed<Booking> = Omit<Booking, 'at'>;

type SoundState = {
  time: SoundTime;
  engine: SoundEngine;
  output: SoundOutput;
  registered: Map<string, InstrumentSource>;
  // What each loaded instrument plays: its own source, or the fallback when its files failed.
  loaded: Map<string, InstrumentSource>;
  // Each instrument's load, so two asks for one instrument fetch its files once.
  loading: Map<string, Promise<boolean>>;
  // How long each loaded recording lasts, in seconds.
  recordingSeconds: Map<string, number>;
  voices: Voice[];
  // How many instruments are loading mid-run. Until none are, bookings wait in `waiting`.
  loadsMidRun: number;
  waiting: (() => void)[];
  quiet: Promise<void>;
};

// v3's volume curve (synthutils.js setVolume): volume 50 plays at the instrument's default volume.
// Volumes come from other plugins' blocks, so they are kept inside 0 to 100 here.
function toLoudness(volume: number, defaultVolume = MIDDLE_VOLUME): number {
  const kept = Math.min(Math.max(volume, 0), LOUDEST_VOLUME);
  const aboveMiddle = (kept - MIDDLE_VOLUME) / MIDDLE_VOLUME;
  const level =
    kept > MIDDLE_VOLUME
      ? defaultVolume + aboveMiddle * (LOUDEST_VOLUME - defaultVolume)
      : (kept / MIDDLE_VOLUME) * defaultVolume;
  return level / LOUDEST_VOLUME;
}

const NOISES: readonly SynthName[] = ['white-noise', 'pink-noise', 'brown-noise'];

// A drum or effect recording, or a noise, has no pitch of its own, so it can't play a tune.
function isTuned(source: InstrumentSource): boolean {
  if (source.kind === 'unpitched-sample') return false;
  return source.kind !== 'synth' || !NOISES.includes(source.synth);
}

function filesOf(source: InstrumentSource): string[] {
  switch (source.kind) {
    case 'sample':
      return source.recordings.map((recording) => recording.url);
    case 'unpitched-sample':
      return [source.url];
    case 'synth':
    case 'designed-synth':
      return [];
  }
}

// Resolves to whether the instrument loaded. A synth is ready at once; a failed file falls back (07 §10.3).
function loadOne(state: SoundState, instrument: string): Promise<boolean> {
  const source = state.registered.get(instrument);
  if (source === undefined || filesOf(source).length === 0) {
    state.loaded.set(instrument, source ?? FALLBACK);
    return Promise.resolve(source !== undefined);
  }
  const files = filesOf(source).map((url) =>
    state.output.loadSample(url).then((seconds) => state.recordingSeconds.set(url, seconds)),
  );
  return Promise.all(files).then(
    () => {
      state.loaded.set(instrument, source);
      return true;
    },
    () => {
      state.loaded.set(instrument, FALLBACK);
      return false;
    },
  );
}

function load(state: SoundState, instruments: readonly string[]): Promise<LoadReport> {
  const notLoaded = [...new Set(instruments)].filter((instrument) => !state.loaded.has(instrument));
  const loads = notLoaded.map((instrument) => {
    const pending = state.loading.get(instrument) ?? loadOne(state, instrument);
    state.loading.set(instrument, pending);
    return pending;
  });
  return Promise.all(loads).then((results) => ({
    failed: notLoaded.filter((_instrument, index) => results[index] !== true),
  }));
}

// A note on a sampled instrument plays the recording nearest its pitch, shifted to it.
function voiceSoundFor(source: InstrumentSource, hz: number): VoiceSound {
  switch (source.kind) {
    case 'sample':
      return { kind: 'sample', ...pickRecording(source.recordings, hz) };
    case 'unpitched-sample':
      return { kind: 'unpitched-sample', url: source.url };
    case 'synth':
      return { kind: 'synth', synth: source.synth };
    case 'designed-synth':
      return { kind: 'designed-synth', design: source.design };
  }
}

// What a note at `hz` plays on this instrument, and how loud its volume 50 is.
function asNote(source: InstrumentSource, hz: number) {
  return { sound: voiceSoundFor(source, hz), hz, defaultVolume: source.defaultVolume };
}

// A hit has no pitch of its own: a synth plays its `hz`, a pitched recording plays middle C.
function asHit(source: InstrumentSource) {
  return asNote(source, source.kind === 'synth' ? source.hz : MIDDLE_C_HZ);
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

function cutFadeOuts(state: SoundState, channel: string, instrument: string, start: number): void {
  const fading = fadingOnChannel(state.voices, channel, instrument, start);
  for (const voice of fading) state.output.stopVoice(voice.id, start);
  state.voices = state.voices.filter((voice) => !fading.includes(voice));
}

// An unpitched recording, like a gong, plays to its end however short its booking is.
function soundingSeconds(state: SoundState, sound: VoiceSound, length: number): number {
  if (sound.kind !== 'unpitched-sample') return length;
  return Math.max(length, state.recordingSeconds.get(sound.url) ?? 0);
}

// `start` is a clock time.
function bookAt(state: SoundState, sound: Untimed<Sound>, start: number): void {
  const { instrument, volume, endVolume, defaultVolume, ...voice } = sound;
  const { channel } = voice;
  const length = Math.max(voice.length, SHORTEST_SECONDS);
  const end = start + soundingSeconds(state, voice.sound, length);
  if (isSingleVoice(voice.sound)) cutFadeOuts(state, channel, instrument, start);
  makeRoom(state, channel, start, end);
  const request: VoiceRequest = {
    ...voice,
    at: start,
    length,
    loudness: toLoudness(volume, defaultVolume),
  };
  if (endVolume !== undefined) request.endLoudness = toLoudness(endVolume, defaultVolume);
  const id = state.output.startVoice(request);
  state.voices.push({ id, channel, instrument, start, end });
}

function bookNow(state: SoundState, { at, ...sound }: Sound): void {
  // A booking that is already late plays now, never in the past (07 §4.3).
  bookAt(state, sound, Math.max(state.time.toClockTime(at), state.time.now()));
}

function loadedSource(state: SoundState, instrument: string): InstrumentSource {
  return state.loaded.get(instrument) ?? FALLBACK;
}

// A preview plays at once, outside any run, so nothing is held while it loads (08 §11.1).
function preview(
  state: SoundState,
  instrument: string,
  makeSound: (source: InstrumentSource) => Untimed<Sound>,
): void {
  const loading = load(state, [instrument]);
  const bookPreview = (): void => {
    bookAt(state, makeSound(loadedSource(state, instrument)), state.time.now());
  };
  // A synth is ready at once; a sample plays as soon as its files are loaded.
  if (state.loaded.has(instrument)) bookPreview();
  else void loading.then(bookPreview);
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
  makeSound: (source: InstrumentSource) => Sound,
): void {
  if (!state.loaded.has(instrument)) loadMidRun(state, instrument);
  const bookLoaded = (): void => {
    bookNow(state, makeSound(loadedSource(state, instrument)));
  };
  // Every booking waits while something loads, so all of them move with the held run.
  if (state.loadsMidRun > 0) state.waiting.push(bookLoaded);
  else bookLoaded();
}

function register(state: SoundState, name: string, source: InstrumentSource): void {
  state.registered.set(name, source);
  state.loaded.delete(name);
  state.loading.delete(name);
}

function listTuned(state: SoundState): string[] {
  return [...state.registered].filter(([, source]) => isTuned(source)).map(([name]) => name);
}

// In a headless render each booking is recorded instead, so an export hears what Play plays (07 §13.2).
function playNote(state: SoundState, note: NoteBooking): void {
  if (state.engine.isRendering()) state.engine.record('sound.note', note.at, note);
  else book(state, note.instrument, (source) => ({ ...note, ...asNote(source, note.hz) }));
}

function playHit(state: SoundState, hit: HitBooking): void {
  if (state.engine.isRendering()) state.engine.record('sound.hit', hit.at, hit);
  else book(state, hit.instrument, (source) => ({ ...hit, ...asHit(source) }));
}

function stopInstrument(state: SoundState, instrument: string, at: number): void {
  const { time, engine } = state;
  if (engine.isRendering()) {
    engine.record('sound.stopInstrument', at, { instrument });
    return;
  }
  const stopNow = (): void => {
    const clockAt = Math.max(time.toClockTime(at), time.now());
    const stopping = voicesOfAt(state.voices, instrument, clockAt);
    for (const voice of stopping) state.output.stopVoice(voice.id, clockAt);
    state.voices = state.voices.filter((voice) => !stopping.includes(voice));
  };
  // While something loads mid-run, bookings wait, so the stop waits behind them.
  if (state.loadsMidRun > 0) state.waiting.push(stopNow);
  else stopNow();
}

function setMasterVolume(state: SoundState, volume: number, at: number): void {
  const { time, engine, output } = state;
  if (engine.isRendering()) {
    engine.record('sound.masterVolume', at, { volume });
    return;
  }
  output.setMasterVolume(toLoudness(volume), Math.max(time.toClockTime(at), time.now()));
}

function silence(state: SoundState): void {
  state.voices = [];
  state.waiting = [];
  state.quiet = state.output.silence(STOP_FADE_SECONDS);
}

function makeState(time: SoundTime, engine: SoundEngine, output: SoundOutput): SoundState {
  return {
    time,
    engine,
    output,
    registered: new Map(),
    loaded: new Map(),
    loading: new Map(),
    recordingSeconds: new Map(),
    voices: [],
    loadsMidRun: 0,
    waiting: [],
    quiet: Promise.resolve(),
  };
}

export function makeSoundService(
  time: SoundTime,
  engine: SoundEngine,
  output: SoundOutput,
): FullSoundService {
  const state = makeState(time, engine, output);
  return {
    registerInstrument: (name, source) => {
      register(state, name, source);
    },
    listInstruments: () => [...state.registered.keys()],
    listTunedInstruments: () => listTuned(state),
    load: (instruments) => load(state, instruments),
    play: (note) => {
      playNote(state, note);
    },
    hit: (hit) => {
      playHit(state, hit);
    },
    playNow: (note) => {
      preview(state, note.instrument, (source) => ({ ...note, ...asNote(source, note.hz) }));
    },
    hitNow: (hit) => {
      preview(state, hit.instrument, (source) => ({ ...hit, ...asHit(source) }));
    },
    stopInstrument: (instrument, at) => {
      stopInstrument(state, instrument, at);
    },
    setMasterVolume: (volume, at) => {
      setMasterVolume(state, volume, at);
    },
    silence: () => {
      silence(state);
    },
    untilQuiet: () => state.quiet,
    instrumentSources: () => new Map(state.registered),
  };
}
