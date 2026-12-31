import { makeApiStandIns } from '@rbs/kernel';
import type { PlainValue, PluginApi } from '@rbs/plugin-api';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';
import { makeNoteHearers } from '../note-hearers';
import type { NoteHearers } from '../note-hearers';
import { makeFakeSound } from './fake-world';
import type { FakeSound } from './fake-world';

/** The clock reads 10 s and the offset is 4 s, so "now" is run time 6. */
const CLOCK_NOW = 10;
const OFFSET = 4;

type FakeApiSetup = {
  settings?: Record<string, PlainValue>;
  sound?: FakeSound;
  hearers?: NoteHearers;
};

const FAKE_TIME: PluginApi['time'] = {
  now: () => CLOCK_NOW,
  toClockTime: (runTime) => runTime + OFFSET,
  runTimeNow: () => CLOCK_NOW - OFFSET,
  startedAt: () => 0,
  isSkipped: () => false,
  provideClock: () => undefined,
  bookVisual: () => undefined,
};

/** A fake of music's own api: its settings, its messages, its words, the clock and the sound service it needs. */
export function makeFakeApi(setup: FakeApiSetup = {}) {
  const sound = setup.sound ?? makeFakeSound();
  const sent: string[] = [];
  const hearers = setup.hearers ?? makeNoteHearers();
  // Cast: music asks this fake only for the sound service and its own note hearers, by their types.
  const findService = (name: string) => (name === 'music.notes' ? hearers : sound) as never;
  const api: PluginApi = {
    ...makeApiStandIns(),
    services: { provide: () => undefined, get: findService, find: findService },
    messages: { send: (name) => sent.push(name), on: () => () => undefined },
    settings: {
      // Cast: a test sets each setting to a value of the type that setting holds.
      read: (setting) => (setup.settings?.[setting.name] ?? setting.default) as never,
      change: () => undefined,
    },
    text: { find: (key) => key, pluginTitle: (plugin) => plugin, findOf: () => undefined },
    announce: () => undefined,
    notify: () => undefined,
    program: { read: () => EMPTY_PROJECT, apply: () => undefined, findSlotValues: () => [] },
    engine: {
      trigger: () => undefined,
      holdRunUntil: () => Promise.resolve(),
      renderHeadless: () => Promise.reject(new Error('Music tests render nothing')),
      isRendering: () => false,
      status: () => 'stopped',
      listThreads: () => [],
      record: () => undefined,
    },
    time: FAKE_TIME,
  };
  return { api, sound, sent };
}
