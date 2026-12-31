import { FALLBACK_SYNTH, MIDDLE_C_HZ } from './instruments';
import { LOUDEST_VOLUME, toLoudness } from './loudness';
import { playPreview } from './preview';
import type { PreviewParts } from './preview';
import { asHit, asNote, filesOf, isTuned } from './source-sounds';
import type {
  HitBooking,
  InstrumentSource,
  LoadReport,
  NoteBooking,
  SoundService,
} from './services';
import { releaseSecondsOf } from './sound-output';
import type { SoundOutput, VoiceRequest, VoiceSound } from './sound-output';
import { makeState } from './sound-state';
import type { Voice } from './voices';
import type { SoundEngine, SoundState, SoundTime } from './sound-state';
import {
  fadingOnChannel,
  forgetFinished,
  isSingleVoice,
  pickVoiceToSteal,
  soundingDuring,
  voicesOfAt,
  VOICE_LIMIT,
} from './voices';

// The fade is short enough to be silent within about 50 ms of pressing Stop.
const STOP_FADE_SECONDS = 0.03;
const SHORTEST_SECONDS = 0.01;

/** The `sound` service, plus what the plugin's own run hooks need. */
export type FullSoundService = SoundService & {
  // Resolves once the last Stop's fade has ended, so a new run never starts during it.
  untilQuiet(): Promise<void>;
  // Every instrument added so far and where its sound comes from, so an offline render plays the same.
  instrumentSources(): Map<string, InstrumentSource>;
  // What books a preview's sounds at clock times, for the `sound.clock` service.
  previewParts: PreviewParts;
};

const FALLBACK: InstrumentSource = { kind: 'synth', synth: FALLBACK_SYNTH, hz: MIDDLE_C_HZ };

// One booking, with run time `at`, once its instrument is known.
type Sound = Omit<VoiceRequest, 'loudness' | 'endLoudness'> & {
  instrument: string;
  volume: number;
  endVolume?: number;
  defaultVolume?: number;
  mixVolume?: number;
};
type Untimed<Booking> = Omit<Booking, 'at'>;

// Resolves to whether the instrument loaded. A synth is ready at once; a failed file falls back.
function loadOne(state: SoundState, instrument: string): Promise<boolean> {
  const source = state.registered.get(instrument);
  if (source === undefined || filesOf(source).length === 0) {
    state.loaded.set(instrument, source ?? FALLBACK);
    return Promise.resolve(source !== undefined);
  }
  const files = filesOf(source).map((url) =>
    state.output.loadSample(url).then((seconds) => state.recordingSeconds.set(url, seconds)),
  );
  const loading = Promise.all(files).then(
    () => true,
    () => false,
  );
  return loading.then((isLoaded) => {
    // A sample changed while its files loaded, so what it plays now loads instead.
    if (state.registered.get(instrument) !== source) return loadOne(state, instrument);
    state.loaded.set(instrument, isLoaded ? source : FALLBACK);
    if (!isLoaded) state.failed.add(instrument);
    return isLoaded;
  });
}

// So the next Play or preview tries a failed file again. Notes until then play the fallback.
function forgetFailed(state: SoundState, instruments: readonly string[]): void {
  for (const instrument of instruments) {
    if (!state.failed.delete(instrument)) continue;
    state.loaded.delete(instrument);
    state.loading.delete(instrument);
  }
}

function load(state: SoundState, instruments: readonly string[]): Promise<LoadReport> {
  forgetFailed(state, instruments);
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

function makeRoom(state: SoundState, channel: string, start: number, silentAt: number): void {
  state.voices = forgetFinished(state.voices, state.time.now());
  const sounding = soundingDuring(state.voices, start, silentAt);
  if (sounding.length < VOICE_LIMIT) return;
  const stolen = pickVoiceToSteal(sounding, channel, start);
  if (stolen === undefined) return;
  state.output.stopVoice(stolen.id, Math.max(stolen.start, start));
  state.voices = state.voices.filter((voice) => voice !== stolen);
}

function stopVoices(state: SoundState, stopping: Voice[], at: number): void {
  for (const voice of stopping) state.output.stopVoice(voice.id, at);
  state.voices = state.voices.filter((voice) => !stopping.includes(voice));
}

// An unpitched recording, like a gong, plays to its end however short its booking is.
function soundingSeconds(state: SoundState, sound: VoiceSound, length: number): number {
  if (sound.kind !== 'unpitched-sample') return length;
  return Math.max(length, state.recordingSeconds.get(sound.url) ?? 0);
}

// `start` is a clock time.
function bookAt(state: SoundState, sound: Untimed<Sound>, start: number): void {
  const { instrument, volume, endVolume, defaultVolume, mixVolume, ...voice } = sound;
  const { channel } = voice;
  const length = Math.max(voice.length, SHORTEST_SECONDS);
  const end = start + soundingSeconds(state, voice.sound, length);
  const silentAt = end + releaseSecondsOf(voice.sound);
  const fading = isSingleVoice(voice.sound)
    ? fadingOnChannel(state.voices, channel, instrument, start)
    : [];
  // The new note cuts those fade-outs and carries straight on from them.
  stopVoices(state, fading, start);
  makeRoom(state, channel, start, silentAt);
  const request: VoiceRequest = {
    ...voice,
    at: start,
    length,
    loudness: toLoudness(volume, defaultVolume),
  };
  if (endVolume !== undefined) request.endLoudness = toLoudness(endVolume, defaultVolume);
  if (mixVolume !== undefined) request.mix = mixVolume / LOUDEST_VOLUME;
  if (fading.length > 0) request.isFollowingOn = true;
  const id = state.output.startVoice(request);
  state.voices.push({ id, channel, instrument, start, end, silentAt });
}

function bookNow(state: SoundState, { at, ...sound }: Sound): void {
  // A booking that is already late plays now, never in the past.
  bookAt(state, sound, Math.max(state.time.toClockTime(at), state.time.now()));
}

function loadedSource(state: SoundState, instrument: string): InstrumentSource {
  return state.loaded.get(instrument) ?? FALLBACK;
}

// A held preview sounds until it is let go, or this long at most. Before its instrument has loaded,
// the release could come before the sound, so the first press plays a short preview instead.
const LONGEST_HOLD_SECONDS = 30;
const FIRST_PRESS_SECONDS = 0.5;

function hold(state: SoundState, note: Untimed<Omit<NoteBooking, 'length'>>): void {
  const isReady = state.loaded.has(note.instrument) && !state.failed.has(note.instrument);
  const length = isReady ? LONGEST_HOLD_SECONDS : FIRST_PRESS_SECONDS;
  preview(state, note.instrument, (source) => ({ ...note, length, ...asNote(source, note.hz) }));
}

function heldOn(state: SoundState, channel: string, now: number): Voice[] {
  return state.voices.filter(
    (voice) => voice.channel === channel && voice.start <= now && voice.end > now,
  );
}

function release(state: SoundState, channel: string): void {
  const now = state.time.now();
  stopVoices(state, heldOn(state, channel, now), now);
}

function bend(state: SoundState, channel: string, hz: number): void {
  const now = state.time.now();
  for (const voice of heldOn(state, channel, now)) state.output.bendVoice(voice.id, hz, now);
}

// A preview plays at once, outside any run, so nothing is held while it loads.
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

// An instrument the scan before Play couldn't see loads now, while the whole run waits.
function loadMidRun(state: SoundState, instrument: string): void {
  const midRun = state.midRun;
  midRun.loads += 1;
  void state.engine.holdRunUntil(load(state, [instrument])).then(() => {
    midRun.loads -= 1;
    if (midRun.loads > 0) return;
    const waiting = midRun.waiting;
    midRun.waiting = [];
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
  if (state.midRun.loads > 0) state.midRun.waiting.push(bookLoaded);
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

// In a headless render each booking is recorded instead, so an export hears what Play plays.
// A run that starts partway books nothing before its start: a time already past would sound at once.
function playNote(state: SoundState, note: NoteBooking): void {
  if (state.engine.isRendering()) state.engine.record('sound.note', note.at, note);
  else if (!state.time.isSkipped(note.at))
    book(state, note.instrument, (source) => ({ ...note, ...asNote(source, note.hz) }));
}

function playHit(state: SoundState, hit: HitBooking): void {
  if (state.engine.isRendering()) state.engine.record('sound.hit', hit.at, hit);
  else if (!state.time.isSkipped(hit.at))
    book(state, hit.instrument, (source) => ({ ...hit, ...asHit(source) }));
}

function stopInstrument(state: SoundState, instrument: string, at: number): void {
  const { time, engine } = state;
  if (engine.isRendering()) {
    engine.record('sound.stopInstrument', at, { instrument });
    return;
  }
  // In a loop it would cut off what the last pass left ringing.
  if (time.isSkipped(at)) return;
  const stopNow = (): void => {
    const clockAt = Math.max(time.toClockTime(at), time.now());
    stopVoices(state, voicesOfAt(state.voices, instrument, clockAt), clockAt);
  };
  // While something loads mid-run, bookings wait, so the stop waits behind them.
  if (state.midRun.loads > 0) state.midRun.waiting.push(stopNow);
  else stopNow();
}

function setMasterVolume(state: SoundState, volume: number, at: number): void {
  const { time, engine, output } = state;
  if (engine.isRendering()) {
    engine.record('sound.masterVolume', at, { volume });
    return;
  }
  const startedAt = time.startedAt();
  if (at > startedAt && time.isSkipped(at)) return;
  // A volume set before the run is heard still counts, from the moment it is.
  const clockAt = Math.max(time.toClockTime(Math.max(at, startedAt)), time.now());
  output.setMasterVolume(toLoudness(volume), clockAt);
}

function silence(state: SoundState): void {
  state.voices = [];
  state.midRun.waiting = [];
  state.midRun = { loads: 0, waiting: [] };
  state.quiet = state.output.silence(STOP_FADE_SECONDS);
}

// A tool's preview books its steps ahead on the clock, so a stop cancels those not yet started.
function previewParts(state: SoundState): PreviewParts {
  return {
    now: () => state.time.now(),
    load: (instruments) => load(state, instruments),
    bookNote: (note, at) => {
      const source = loadedSource(state, note.instrument);
      bookAt(state, { ...note, ...asNote(source, note.hz) }, at);
    },
    bookHit: (hit, at) => {
      bookAt(state, { ...hit, ...asHit(loadedSource(state, hit.instrument)) }, at);
    },
    cancelAfter: (channels, at) => {
      const later = state.voices.filter((voice) => voice.start > at);
      stopVoices(
        state,
        later.filter((voice) => channels.includes(voice.channel)),
        at,
      );
    },
  };
}

// The previews a picker or a tool plays at once, outside any run.
function makePreviews(
  state: SoundState,
): Pick<SoundService, 'playNow' | 'hitNow' | 'holdNow' | 'bendNow' | 'releaseNow' | 'playPreview'> {
  return {
    playPreview: (steps, showStep, nextSteps) =>
      playPreview(previewParts(state), steps, showStep, nextSteps),
    playNow: (note) => {
      preview(state, note.instrument, (source) => ({ ...note, ...asNote(source, note.hz) }));
    },
    hitNow: (hit) => {
      preview(state, hit.instrument, (source) => ({ ...hit, ...asHit(source) }));
    },
    holdNow: (note) => {
      hold(state, note);
    },
    bendNow: (channel, hz) => {
      bend(state, channel, hz);
    },
    releaseNow: (channel) => {
      release(state, channel);
    },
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
    ...makePreviews(state),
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
    previewParts: previewParts(state),
  };
}
