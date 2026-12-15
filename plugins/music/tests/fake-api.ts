import type { PlainValue, PluginApi, Project } from '@rbs/plugin-api';
import { makeNoteHearers } from '../note-hearers';
import type { NoteHearers } from '../note-hearers';
import { makeFakeSound } from './fake-world';
import type { FakeSound } from './fake-world';

/** The clock reads 10 s and the offset is 4 s, so "now" is run time 6. */
const CLOCK_NOW = 10;
const OFFSET = 4;

// An empty project, with no saved settings: a test sets what it needs through `setup.settings`.
const EMPTY_PROJECT: Project = {
  format: 1,
  id: '',
  title: '',
  created: '',
  modified: '',
  app: '',
  plugins: [],
  settings: {},
  pluginData: {},
  assets: [],
  stacks: [],
  blocks: {},
};

// No tool windows, editor or Play here.
const NO_TOOLS: PluginApi['tools'] = {
  open: () => undefined,
  showBlock: () => undefined,
  play: () => Promise.resolve(false),
};

// No plugin's blocks here.
const NO_BLOCKS: PluginApi['blocks'] = { find: () => undefined, list: () => [] };

// No project files here: an opener is never asked, and no save file is made, read or opened.
const NO_FILES: PluginApi['files'] = {
  addOpener: () => () => undefined,
  saveFile: () => Promise.reject(new Error('No save file here')),
  readFile: () => Promise.reject(new Error('No save file here')),
  openProject: () => Promise.reject(new Error('No save file here')),
};

type FakeApiSetup = {
  settings?: Record<string, PlainValue>;
  sound?: FakeSound;
  hearers?: NoteHearers;
};

const FAKE_TIME: PluginApi['time'] = {
  now: () => CLOCK_NOW,
  toClockTime: (runTime) => runTime + OFFSET,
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
    services: { provide: () => undefined, get: findService, find: findService },
    messages: { send: (name) => sent.push(name), on: () => () => undefined },
    settings: {
      // Cast: a test sets each setting to a value of the type that setting holds.
      read: (setting) => (setup.settings?.[setting.name] ?? setting.default) as never,
      change: () => undefined,
    },
    text: { find: (key) => key, pluginTitle: (plugin) => plugin },
    announce: () => undefined,
    notify: () => undefined,
    program: { read: () => EMPTY_PROJECT, apply: () => undefined, findSlotValues: () => [] },
    blocks: NO_BLOCKS,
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
    tools: NO_TOOLS,
    assets: {
      store: () => Promise.reject(new Error('Music keeps no assets')),
      read: () => Promise.resolve(undefined),
    },
    files: NO_FILES,
    server: { address: () => null },
  };
  return { api, sound, sent };
}
