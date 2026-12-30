import { readFileSync } from 'node:fs';
import { createTestClock } from '@rbs/engine';
import type { TestClock } from '@rbs/engine';
import type { CatalogEntry } from '@rbs/kernel';
import { defineBlock, definePlugin, PLUGIN_API_VERSION } from '@rbs/plugin-api';
import type {
  BlockId,
  PlainObject,
  PlainValue,
  PluginContents,
  SentMessage,
} from '@rbs/plugin-api';
import type { SoundMicService, SoundService } from '../../../plugins/sound/services';
import { makeNamesService } from '../../../plugins/sound/instrument-names';
import { BUILT_IN_INSTRUMENTS } from '../../../plugins/sound/instruments';
import { catalog } from '../src/catalog';
import type { PeopleStore } from '@rbs/app';
import { NO_ASSETS, NO_TOOL_WINDOWS, NO_USER_SETTINGS, startBase } from '../src/start-base';
import type { Base } from '../src/start-base';

// A tool shows the blocks it made, and with no editor there is nothing to scroll to.
const QUIET_TOOL_WINDOWS: typeof NO_TOOL_WINDOWS = {
  ...NO_TOOL_WINDOWS,
  showBlock: () => undefined,
};

const TICK_SECONDS = 0.025;
const MOST_TICKS = 1000;

// The base, its test clock, the errors the Kernel skipped past, and the words of each notification sent.
export type TestBase = Base & { clock: TestClock; errors: Error[]; notified: string[] };

export function readTestFile(name: string): string {
  return readFileSync(new URL(name, import.meta.url), 'utf8');
}

// A plugin made inside a test, to add to the real catalog.
export function makeTestPlugin(
  name: string,
  needs: string[],
  contents: PluginContents,
): CatalogEntry {
  const info = { name, version: 1, api: PLUGIN_API_VERSION, title: '', description: '', needs };
  return { info, load: () => Promise.resolve(contents) };
}

const INSTRUMENTS = BUILT_IN_INSTRUMENTS.map(({ name }) => `sound.${name}`);

// The whole sound service, playing nothing. A test's own stand-in spreads it and replaces the parts it watches.
export const quietSoundService: SoundService = {
  registerInstrument: () => undefined,
  listInstruments: () => INSTRUMENTS,
  listTunedInstruments: () => INSTRUMENTS,
  load: () => Promise.resolve({ failed: [] }),
  play: () => undefined,
  hit: () => undefined,
  setMasterVolume: () => undefined,
  playNow: () => undefined,
  hitNow: () => undefined,
  silence: () => undefined,
  stopInstrument: () => undefined,
  holdNow: () => undefined,
  bendNow: () => undefined,
  releaseNow: () => undefined,
  playPreview: () => () => undefined,
};

/** A headless run never opens the microphone, so it always hears silence. */
export const silentMic: SoundMicService = {
  open: () => Promise.resolve(false),
  read: () => ({ loudness: 0, hz: 0, sureness: 0 }),
  close: () => undefined,
  startRecording: () => Promise.resolve(false),
  stopRecording: () => Promise.resolve(undefined),
};

const quietSound = definePlugin({
  start(api) {
    api.services.provide('sound', quietSoundService);
    api.services.provide('sound.names', makeNamesService(api));
  },
});

// The real sound plugin needs a browser's audio, so these tests use one that plays nothing.
const testCatalog: CatalogEntry[] = catalog.map((entry) =>
  entry.info.name === 'sound' ? { ...entry, load: () => Promise.resolve(quietSound) } : entry,
);

// A test's own plugin replaces the catalog's plugin of the same name, like the real sound plugin.
function withoutReplaced(entries: CatalogEntry[], extraPlugins: CatalogEntry[]): CatalogEntry[] {
  const replaced = new Set(extraPlugins.map((entry) => entry.info.name));
  return entries.filter((entry) => !replaced.has(entry.info.name));
}

// Settings from outside the project: the preset's, grouped by owner, and the user's, by full name.
// `assets`, `toolWindows` and `people` stand in for this browser's files, the App's tool windows and the people its workspace draws; by default there are none.
type TestSettings = {
  presetSettings?: Record<string, PlainObject>;
  userValues?: Record<string, PlainValue>;
  assets?: Base['assets'];
  toolWindows?: typeof NO_TOOL_WINDOWS;
  people?: PeopleStore;
};

// The real Kernel, Program and Engine, with the real plugins but a quiet sound, on the test clock.
export async function startTestBase(
  chosen: string[],
  extraPlugins: CatalogEntry[] = [],
  settings: TestSettings = {},
): Promise<TestBase> {
  const clock = createTestClock();
  const errors: Error[] = [];
  const notified: string[] = [];
  const toolWindows = settings.toolWindows ?? QUIET_TOOL_WINDOWS;
  const base = await startBase({
    catalog: [...withoutReplaced(testCatalog, extraPlugins), ...extraPlugins],
    chosen,
    presetSettings: settings.presetSettings ?? {},
    readUserValues: () => settings.userValues ?? {},
    changeUserSetting: NO_USER_SETTINGS.changeUserSetting,
    clock,
    timer: clock,
    announce: () => undefined,
    notify: (notification) => notified.push(notification.words),
    assets: settings.assets ?? NO_ASSETS,
    openTool: toolWindows.openTool,
    showBlock: toolWindows.showBlock,
    showPalette: toolWindows.showPalette,
    openSettings: toolWindows.openSettings,
    people: settings.people,
    reportError: (error) => errors.push(error),
  });
  return { ...base, clock, errors, notified };
}

// Opens project file text and checks it needed no repairs.
export function openProject(base: Base, fileText: string): void {
  const problems = base.program.open(fileText);
  if (problems.length > 0) throw new Error(`The project has problems: ${JSON.stringify(problems)}`);
}

// A plugin whose block sends logic's message, which it may not do.
const impostor = definePlugin({
  blocks: [
    defineBlock({
      name: 'pretend',
      palette: 'test',
      shape: 'command',
      run: (ctx) => {
        ctx.send('logic.printed', { text: 'fake', thread: ctx.thread.id });
      },
    }),
  ],
});

export async function startWithImpostor(): Promise<TestBase> {
  const base = await startTestBase(
    ['logic', 'impostor'],
    [makeTestPlugin('impostor', [], impostor)],
  );
  openProject(base, readTestFile('projects/impostor.json'));
  return base;
}

export async function startWithProject(fileName: string): Promise<TestBase> {
  const base = await startTestBase(['logic']);
  openProject(base, readTestFile(`projects/${fileName}`));
  return base;
}

// Messages are delivered after the current step, so tests wait one step.
export function messagesDelivered(): Promise<void> {
  return Promise.resolve();
}

// Presses Play and ticks the test clock like the page's timer, until the run finishes.
export async function runLive(base: TestBase): Promise<void> {
  await base.engine.play(1);
  for (let tick = 0; tick < MOST_TICKS && base.engine.status() !== 'stopped'; tick++) {
    base.clock.advance(TICK_SECONDS);
  }
  if (base.engine.status() !== 'stopped') {
    throw new Error(`The run is still running after ${MOST_TICKS} ticks`);
  }
  await messagesDelivered();
}

/** The first block of this kind in the open project. */
export function blockNamed(base: Base, name: string): BlockId {
  const found = Object.entries(base.program.read().blocks).find(([, block]) => block.name === name);
  if (found === undefined) throw new Error(`The project has no ${name}`);
  return found[0];
}

/** Plays from a block, or loops it. A search longer than one tick goes on at the next one, and no sound is made meanwhile. */
export async function playFrom(base: TestBase, block: BlockId, isLooping: boolean): Promise<void> {
  let answer: string | undefined;
  void base.engine.playFrom({ block, seed: 1, isLooping }).then((given) => {
    answer = given;
  });
  while (answer === undefined) {
    await new Promise((resolve) => setImmediate(resolve));
    if (base.engine.status() === 'stopped') base.clock.advance(0);
  }
  if (answer !== 'playing') throw new Error(`The block can't be played: ${answer}`);
}

export function hearMessages(base: Base, name: string): SentMessage[] {
  const heard: SentMessage[] = [];
  base.kernel.messages.on(name, (message) => heard.push(message));
  return heard;
}

function readText(data: PlainValue): PlainValue {
  if (typeof data !== 'object' || data === null || !('text' in data)) return null;
  return data.text ?? null;
}

// The words logic's print blocks printed, in order.
export function printedLines(messages: readonly SentMessage[]): PlainValue[] {
  return messages
    .filter((message) => message.name === 'logic.printed')
    .map((message) => readText(message.data));
}
