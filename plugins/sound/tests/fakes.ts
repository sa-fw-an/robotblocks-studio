import { makeApiStandIns } from '@rbs/kernel';
import type {
  Booking,
  Clock,
  EngineApi,
  PlainValue,
  PluginApi,
  ServiceName,
  TimeApi,
} from '@rbs/plugin-api';
import type { SoundService } from '../services';
import type { SoundOutput, VoiceRequest } from '../sound-output';
import { makeSoundService } from '../sound-service';

/** The instrument and volume of a plain test tone. */
export const TONE = { instrument: 'sound.sine', volume: 100 };

type RecordedEvent =
  | ({ kind: 'start'; voice: number } & VoiceRequest)
  | { kind: 'stop'; voice: number; at: number }
  | { kind: 'bend'; voice: number; hz: number; at: number }
  | { kind: 'masterVolume'; loudness: number; at: number }
  | { kind: 'mixes'; ofThreads1To3: number[] }
  | { kind: 'silence'; fadeSeconds: number }
  | { kind: 'unlock' }
  | { kind: 'dispose' };

/** A fake audio device: it records what the plugin asks of it, so tests never touch real audio. */
export type FakeOutput = {
  output: SoundOutput;
  events: RecordedEvent[];
  clock: { now: number };
  // Turns sound on or off, as a click or a phone call would.
  setUnlocked(isOn: boolean): void;
  // Ends the fade that the last silence started.
  finishFade(): void;
  // Every recording asked for, in order, and the addresses that fail to load, as a missing file would.
  loadedUrls: string[];
  missingUrls: Set<string>;
  // How long each recording lasts, in seconds. A recording not listed lasts 0 s.
  recordingSeconds: Map<string, number>;
};

function makeFakeFiles() {
  const loadedUrls: string[] = [];
  const missingUrls = new Set<string>();
  const recordingSeconds = new Map<string, number>();
  const loadSample = (url: string): Promise<number> => {
    loadedUrls.push(url);
    if (missingUrls.has(url)) return Promise.reject(new Error(`No ${url}`));
    return Promise.resolve(recordingSeconds.get(url) ?? 0);
  };
  return { loadSample, loadedUrls, missingUrls, recordingSeconds };
}

// Whether sound is on, and who hears when that changes.
function makeFakeUnlock() {
  const listeners: (() => void)[] = [];
  let isOn = false;
  return {
    isUnlocked: () => isOn,
    onUnlockChange: (listener: () => void) => listeners.push(listener),
    setUnlocked: (turnOn: boolean): void => {
      isOn = turnOn;
      for (const listener of listeners) listener();
    },
  };
}

export function makeFakeOutput(): FakeOutput {
  const events: RecordedEvent[] = [];
  const clock = { now: 0 };
  const { setUnlocked, ...unlock } = makeFakeUnlock();
  const { loadSample, ...files } = makeFakeFiles();
  const { finishFade, ...fade } = makeFakeFade(events);
  let nextVoice = 0;
  const output: SoundOutput = {
    now: () => clock.now,
    ready: () => {
      events.push({ kind: 'unlock' });
      return Promise.resolve(true);
    },
    outputDelay: () => 0,
    loadSample,
    startVoice(request) {
      events.push({ kind: 'start', voice: nextVoice, ...request });
      nextVoice += 1;
      return nextVoice - 1;
    },
    bendVoice: (voice, hz, at) => events.push({ kind: 'bend', voice, hz, at }),
    stopVoice: (voice, at) => events.push({ kind: 'stop', voice, at }),
    setMasterVolume: (loudness, at) => events.push({ kind: 'masterVolume', loudness, at }),
    moveMixes: (mixOf) => events.push({ kind: 'mixes', ofThreads1To3: [1, 2, 3].map(mixOf) }),
    ...fade,
    ...unlock,
    dispose: () => events.push({ kind: 'dispose' }),
  };
  return { output, events, clock, ...files, setUnlocked, finishFade };
}

// A silence that lasts until the test ends its fade.
function makeFakeFade(events: RecordedEvent[]) {
  let endFade = (): void => undefined;
  return {
    silence(fadeSeconds: number): Promise<void> {
      events.push({ kind: 'silence', fadeSeconds });
      return new Promise((resolve) => {
        endFade = resolve;
      });
    },
    finishFade: () => {
      endFade();
    },
  };
}

// Clock time is run time + offset. Tests move `clock.now` by hand.
function makeFakeTime(clock: { now: number }, offset: number, startedAt: number): TimeApi {
  return {
    now: () => clock.now,
    toClockTime: (runTime) => runTime + offset,
    runTimeNow: () => clock.now - offset,
    startedAt: () => startedAt,
    isSkipped: (runTime = 0) => runTime < startedAt,
    provideClock: () => undefined,
    bookVisual: () => undefined,
  };
}

/** A headless render the test can switch on: while it is on, booking services record into `bookings`. */
type FakeRender = { isOn: boolean; bookings: Booking[] };

/** An engine api that records every hold, and every booking while the fake render is on. */
function makeFakeEngine(): { engine: EngineApi; holds: Promise<unknown>[]; render: FakeRender } {
  const holds: Promise<unknown>[] = [];
  const render: FakeRender = { isOn: false, bookings: [] };
  const engine: EngineApi = {
    trigger: () => undefined,
    holdRunUntil(ready) {
      holds.push(ready);
      return ready.then(() => undefined);
    },
    renderHeadless: () => Promise.reject(new Error('Sound tests render nothing')),
    isRendering: () => render.isOn,
    status: () => 'stopped',
    listThreads: () => [],
    record: (name, runTime, data) => render.bookings.push({ name, runTime, data }),
  };
  return { engine, holds, render };
}

/** A services api that hands back whatever was provided under a name. */
function makeFakeServices(): PluginApi['services'] {
  const provided = new Map<string, object>();
  return {
    provide: (name, service) => provided.set(name, service),
    get: <Service>(name: ServiceName<Service>): Service => {
      const service = provided.get(name);
      if (service === undefined) throw new Error(`No service called ${name}`);
      // The test hands back the service provided under that name.
      return service as Service;
    },
    find: () => undefined,
  };
}

/** A plugin api whose services are the ones provided to it, with the given slot values in the project. */
export function makeFakeApi(clock: { now: number }, slotValues: PlainValue[] = []) {
  const clocks: Clock[] = [];
  const announced: string[] = [];
  const notified: string[] = [];
  const { engine, holds } = makeFakeEngine();
  const standIns = makeApiStandIns();
  const api: PluginApi = {
    ...standIns,
    services: makeFakeServices(),
    messages: { send: () => undefined, on: () => () => undefined },
    settings: { read: (setting) => setting.default, change: notInTheseTests },
    text: { find: (key) => key, pluginTitle: (plugin) => plugin, findOf: () => undefined },
    announce: (key) => announced.push(key),
    notify: (key) => notified.push(key),
    program: { ...standIns.program, findSlotValues: () => slotValues },
    engine,
    time: { ...makeFakeTime(clock, 0, 0), provideClock: (given) => clocks.push(given) },
  };
  return {
    api,
    holds,
    clocks,
    announced,
    notified,
    sound: () => api.services.get<SoundService>('sound'),
  };
}

function notInTheseTests(): never {
  throw new Error('The sound plugin never reads or changes the project');
}

/** The sound service on a fake output, with the plain test tone already loaded, in a run heard from `startedAt` on. */
export async function makeTestSound(offset = 0, startedAt = 0) {
  const fake = makeFakeOutput();
  const { engine, holds, render } = makeFakeEngine();
  const sound = makeSoundService(makeFakeTime(fake.clock, offset, startedAt), engine, fake.output);
  sound.registerInstrument(TONE.instrument, { kind: 'synth', synth: 'sine', hz: 440 });
  await sound.load([TONE.instrument]);
  return { ...fake, sound, holds, render };
}
