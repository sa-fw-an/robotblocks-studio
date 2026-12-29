import { listAppActions } from '@rbs/app';
import type { ActionsApi, Project } from '@rbs/plugin-api';
import { makeEmptyProject } from '@rbs/program';
import { makeEnglishFindText } from '../src/player/player-words';
import { findFirstBlocks } from '../src/presets/first-blocks';
import { catalog } from '../src/catalog';
import { startExportBase } from '../tests/export-base';
import type { TestBase } from '../tests/test-base';

/** The app with every plugin and no screen, and the names of its actions that ran. */
export type Studio = { base: TestBase; actionsRun: string[] };

const EVERY_PLUGIN = catalog.map((entry) => entry.info.name);
const START_DATE = '2026-01-01T00:00:00.000Z';
const CHANGED_DATE = '2026-01-02T00:00:00.000Z';

function projectText(parts: Partial<Project>): string {
  const made = { id: 'p_ask', title: '', now: START_DATE, appVersion: '0.1.0' };
  return JSON.stringify({ ...makeEmptyProject(made), ...parts });
}

/** The save text of a project with the app's first blocks, as New project makes it. */
export function firstProjectText(): string {
  return projectText({ ...findFirstBlocks('studio', EVERY_PLUGIN) });
}

/** The save text of a project someone worked on, with these stacks and blocks. */
export function workedOnText({ stacks, blocks }: Pick<Project, 'stacks' | 'blocks'>): string {
  return projectText({ title: 'My project', modified: CHANGED_DATE, stacks, blocks });
}

// New project and redo happen; the rest open windows or save files, so they are only written down.
function makeActions({ kernel, program }: TestBase, actionsRun: string[]): ActionsApi {
  const list = () =>
    listAppActions({ kernel, findText: makeEnglishFindText(), hiddenPlugins: new Set() });
  return {
    list,
    run: (name) => {
      if (!list().some((action) => action.name === name)) return Promise.resolve(false);
      actionsRun.push(name);
      if (name === 'app.newProject') program.open(firstProjectText());
      if (name === 'app.redo') program.redo();
      return Promise.resolve(true);
    },
    rename: (title) => {
      program.setTitle(title);
      return Promise.resolve();
    },
    listOffPlugins: () => [],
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
  // Ask reads the app's language from the page.
  Object.assign(globalThis, { document: { documentElement: { lang: 'en' } } });
  const { base } = await startExportBase('no-blocks.json', EVERY_PLUGIN);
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
