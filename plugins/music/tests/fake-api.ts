import type { PlainValue, PluginApi } from '@rbs/plugin-api';
import { makeFakeSound } from './fake-world';
import type { FakeSound } from './fake-world';

/** The clock reads 10 s and the offset is 4 s, so "now" is run time 6. */
const CLOCK_NOW = 10;
const OFFSET = 4;

type FakeApiSetup = { settings?: Record<string, PlainValue>; sound?: FakeSound };

/** A fake of music's own api: its settings, its messages, its words, the clock and the sound service it needs. */
export function makeFakeApi(setup: FakeApiSetup = {}) {
  const sound = setup.sound ?? makeFakeSound();
  const sent: string[] = [];
  const api: PluginApi = {
    services: { provide: () => undefined, get: () => sound as never, find: () => sound as never },
    messages: { send: (name) => sent.push(name), on: () => undefined },
    settings: {
      read: (setting) => (setup.settings?.[setting.name] ?? setting.default) as never,
      change: () => undefined,
    },
    text: { find: (key) => key, pluginTitle: (plugin) => plugin },
    announce: () => undefined,
    notify: () => undefined,
    program: { read: () => ({}) as never, apply: () => undefined, findSlotValues: () => [] },
    engine: {
      trigger: () => undefined,
      holdRunUntil: () => Promise.resolve(),
      renderHeadless: () => Promise.reject(new Error('Music tests render nothing')),
      isRendering: () => false,
      status: () => 'stopped',
      listThreads: () => [],
      record: () => undefined,
    },
    time: {
      now: () => CLOCK_NOW,
      toClockTime: (runTime) => runTime + OFFSET,
      provideClock: () => undefined,
      bookVisual: () => undefined,
    },
    tools: { open: () => undefined, showBlock: () => undefined },
    assets: {
      store: () => Promise.reject(new Error('Music keeps no assets')),
      read: () => Promise.resolve(undefined),
    },
  };
  return { api, sound, sent };
}
