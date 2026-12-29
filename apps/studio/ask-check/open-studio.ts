import { definePlugin } from '@rbs/plugin-api';
import type { ActionsApi, AppAction, PlainValue, Project } from '@rbs/plugin-api';
import { makeEmptyProject } from '@rbs/program';
import type { SoundMicService, SoundService } from '../../../plugins/sound/services';
import { makeEnglishFindText } from '../src/player/player-words';
import { findFirstBlocks } from '../src/presets/first-blocks';
import { catalog } from '../src/catalog';
import { makeTestPlugin, quietSoundService, startTestBase } from '../tests/test-base';
import type { TestBase } from '../tests/test-base';

/** The app with every plugin and no screen, and the names of its actions that ran. */
export type Studio = { base: TestBase; actionsRun: string[] };

const EVERY_PLUGIN = catalog.map((entry) => entry.info.name);
const START_DATE = '2026-01-01T00:00:00.000Z';
const CHANGED_DATE = '2026-01-02T00:00:00.000Z';

const SILENT_MIC: SoundMicService = {
  open: () => Promise.resolve(false),
  read: () => ({ loudness: 0, hz: 0, sureness: 0 }),
  close: () => undefined,
  startRecording: () => Promise.resolve(false),
  stopRecording: () => Promise.resolve(undefined),
};

// Makes no sound, but a run with no screen records each note and hit, as the real plugin does.
const recordedSound = definePlugin({
  start(api) {
    const record = (name: string, at: number, data: PlainValue) => {
      if (api.engine.isRendering()) api.engine.record(name, at, data);
    };
    const sound: SoundService = {
      ...quietSoundService,
      play: (note) => {
        record('sound.note', note.at, note);
      },
      hit: (hit) => {
        record('sound.hit', hit.at, hit);
      },
    };
    api.services.provide('sound', sound);
    api.services.provide('sound.mic', SILENT_MIC);
  },
});

/** The save text of a project with the app's first blocks, as New project makes it. */
export function firstProjectText(): string {
  const project = makeEmptyProject({
    id: 'p_first',
    title: '',
    now: START_DATE,
    appVersion: '0.1.0',
  });
  return JSON.stringify({ ...project, ...findFirstBlocks('studio', EVERY_PLUGIN) });
}

/** The save text of a project someone worked on, with these stacks and blocks. */
export function workedOnText({ stacks, blocks }: Pick<Project, 'stacks' | 'blocks'>): string {
  const project = makeEmptyProject({
    id: 'p_mine',
    title: 'My project',
    now: START_DATE,
    appVersion: '0.1.0',
  });
  return JSON.stringify({ ...project, modified: CHANGED_DATE, stacks, blocks });
}

// The same names and words as the window's own list (base/app/src/window/app-actions.ts), which needs the whole window.
function listActions({ kernel }: TestBase): AppAction[] {
  const { tools, exporters, pieces, projectMenuItems } = kernel.registry;
  const findText = makeEnglishFindText();
  const buttonSpaces = ['toolbar.end', 'stage.buttons', 'help.menu'];
  const buttons = [...pieces].filter(
    ([, piece]) => piece.act !== undefined && buttonSpaces.includes(piece.space),
  );
  const named = (key: string, name: string) => findText(key).replace('{name}', findText(name));
  return [
    { name: 'app.newProject', words: findText('window.start.newProject') },
    { name: 'app.redo', words: findText('window.redo') },
    { name: 'app.settings', words: named('window.actions.open', 'window.settings.title') },
    ...[...tools].map(([name, { title }]) => ({
      name: `tool.${name}`,
      words: named('window.actions.open', title),
    })),
    ...[...buttons, ...projectMenuItems].map(([name, { label }]) => ({
      name: `press.${name}`,
      words: findText(label),
    })),
    ...[...exporters].map(([name, { label }]) => ({
      name: `save.${name}`,
      words: named('window.actions.save', label),
    })),
  ];
}

// New project and redo happen; the rest open windows or save files, so they are only written down.
function makeActions(base: TestBase, actionsRun: string[]): ActionsApi {
  return {
    list: () => listActions(base),
    run: (name) => {
      if (!listActions(base).some((action) => action.name === name)) return Promise.resolve(false);
      actionsRun.push(name);
      if (name === 'app.newProject') base.program.open(firstProjectText());
      if (name === 'app.redo') base.program.redo();
      return Promise.resolve(true);
    },
    rename: (title) => {
      base.program.setTitle(title);
      return Promise.resolve();
    },
    turnOnPlugins: () => undefined,
    playFrom: () => Promise.resolve(false),
  };
}

/** What starts a stack topped by this block, like `play` or `sensors.keyPressed`, or nothing for another block. */
export function findTrigger({ kernel }: TestBase, blockName: string) {
  const definition = kernel.registry.blocks.get(blockName);
  return definition?.shape === 'start' ? definition.trigger : undefined;
}

function hasPlayStack(base: TestBase): boolean {
  const { stacks, blocks } = base.program.read();
  return stacks.some(({ top }) => findTrigger(base, blocks[top]?.name ?? '') === 'play');
}

/** Starts the app with every plugin, in English, with no screen. Its Play and Stop are only written down. */
export async function openStudio(): Promise<Studio> {
  const base = await startTestBase(EVERY_PLUGIN, [makeTestPlugin('sound', [], recordedSound)]);
  const actionsRun: string[] = [];
  base.setWords(makeEnglishFindText());
  const notUsed = () => Promise.resolve(false);
  base.setRunner({
    play: () => {
      actionsRun.push('play');
      return Promise.resolve(hasPlayStack(base));
    },
    stop: () => actionsRun.push('stop'),
    step: () => Promise.resolve(),
    resume: () => undefined,
    playProgram: notUsed,
  });
  base.setWindowParts({
    actions: makeActions(base, actionsRun),
    openProject: notUsed,
    blocksPicture: () => '',
  });
  return { base, actionsRun };
}
