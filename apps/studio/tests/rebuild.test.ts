import { canStop, connectRun } from '@rbs/app';
import { runHeadless } from '@rbs/engine';
import { defineBlock, definePlugin } from '@rbs/plugin-api';
import type { EditStep, PluginApi } from '@rbs/plugin-api';
import type { CatalogEntry } from '@rbs/kernel';
import { makeEmptyProject } from '@rbs/program';
import { expect, test } from 'vitest';
import type { Base } from '../src/start-base';
import {
  hearMessages,
  makeTestPlugin,
  messagesDelivered,
  openProject,
  startTestBase,
} from './test-base';

const snail = makeTestPlugin(
  'snail',
  [],
  definePlugin({
    blocks: [
      defineBlock({ name: 'go', palette: 'snail', shape: 'start', trigger: 'play' }),
      defineBlock({
        name: 'crawl',
        palette: 'snail',
        shape: 'command',
        slots: { steps: { type: 'number', default: 1 } },
        run(ctx) {
          ctx.send('snail.crawled', null);
        },
      }),
    ],
    messages: ['crawled'],
  }),
);

const CRAWL_TWO: EditStep = {
  label: 'Change value',
  source: 'user',
  changes: [{ kind: 'setSlot', id: 'c1', slot: 'steps', before: 1, after: 2 }],
  focus: ['c1'],
};

const WITH_SNAIL = { chosen: ['logic', 'snail'], presetSettings: {} };
const WITHOUT_SNAIL = { chosen: ['logic'], presetSettings: {} };

async function startWithSnailProject(extraPlugins: CatalogEntry[] = []) {
  const base = await startTestBase(['logic', 'snail'], [snail, ...extraPlugins]);
  const empty = makeEmptyProject({ id: 'p1', title: '', now: '', appVersion: '0.1.0' });
  const blocks = {
    s1: { name: 'snail.go', inside: { do: 'c1' } },
    c1: { name: 'snail.crawl', slots: { steps: 1 } },
  };
  const project = { ...empty, blocks, stacks: [{ top: 's1', x: 0, y: 0 }] };
  openProject(base, JSON.stringify(project));
  return base;
}

function isPlaceholder(base: Base, fullName: string): boolean {
  return base.programSetup.findBlock(fullName) === undefined;
}

test('switching preset keeps the project, with placeholders for the blocks of plugins that are off', async () => {
  const base = await startWithSnailProject();
  const blocks = base.program.read().blocks;

  const rebuilt = await base.rebuild(WITHOUT_SNAIL);

  expect(rebuilt.program.read().blocks).toBe(blocks);
  expect(isPlaceholder(rebuilt, 'snail.crawl')).toBe(true);
  expect(rebuilt.program.read().plugins).toContainEqual({ name: 'snail', version: 1 });
});

test('turning the plugin back on makes its placeholders real blocks again', async () => {
  const base = await startWithSnailProject();

  const off = await base.rebuild(WITHOUT_SNAIL);
  const on = await off.rebuild(WITH_SNAIL);

  expect(isPlaceholder(on, 'snail.crawl')).toBe(false);
  const result = await runHeadless(on.runParts, { seed: 1 });
  expect(result.messages.map((message) => message.name)).toContain('snail.crawled');
});

test('A toggle rebuild keeps the project and undo', async () => {
  const base = await startWithSnailProject();
  base.program.apply(CRAWL_TWO);

  const rebuilt = await base.rebuild(WITHOUT_SNAIL);
  rebuilt.program.undo();

  expect(rebuilt.program.read().blocks.c1?.slots).toEqual({ steps: 1 });
});

test('a rebuild stops a running program first', async () => {
  const base = await startWithSnailProject();
  await base.engine.play(1);

  await base.rebuild(WITH_SNAIL);

  expect(base.engine.status()).toBe('stopped');
});

test('the old stage can still ask the time while a rebuild goes on, so a drawing in progress keeps painting', async () => {
  let api: PluginApi | undefined;
  const wall = makeTestPlugin('wall', [], {
    start(started) {
      api = started;
    },
  });
  const base = await startTestBase(['logic', 'wall'], [wall]);

  const rebuilding = base.rebuild(WITHOUT_SNAIL);

  expect(api?.time.now()).toBe(0);
  await rebuilding;
});

test("the base's listeners still hear the project change after a rebuild", async () => {
  const base = await startWithSnailProject();
  const heard = hearMessages(base, 'program.changed');

  const rebuilt = await base.rebuild(WITHOUT_SNAIL);
  rebuilt.program.apply(CRAWL_TWO);
  await messagesDelivered();

  expect(heard).toHaveLength(1);
});

// A plugin whose download waits until the test lets it finish.
function makeSlowPlugin() {
  const download = Promise.withResolvers<null>();
  const entry = makeTestPlugin('slow', [], definePlugin({}));
  const slow: CatalogEntry = { ...entry, load: () => download.promise.then(entry.load) };
  return {
    slow,
    finishDownload: () => {
      download.resolve(null);
    },
  };
}

test('a redraw or an edit during a rebuild still sees the old blocks', async () => {
  const { slow, finishDownload } = makeSlowPlugin();
  const base = await startWithSnailProject([slow]);

  const rebuilding = base.rebuild({ chosen: ['logic', 'slow'], presetSettings: {} });
  base.program.apply(CRAWL_TWO);

  expect(base.kernel.registry.blocks.has('snail.crawl')).toBe(true);
  expect(isPlaceholder(base, 'snail.crawl')).toBe(false);
  expect(base.program.read().blocks.c1?.slots).toEqual({ steps: 2 });
  finishDownload();
  await rebuilding;
});

// The Program lists the old set's plugins in the project, so autosave has nothing new to write.
test('a rebuild leaves the saved file as it was, so autosave needs no new save', async () => {
  const base = await startWithSnailProject();
  const savedBefore = base.program.save();

  const rebuilt = await base.rebuild(WITHOUT_SNAIL);

  expect(rebuilt.program.save()).toBe(savedBefore);
});

test('a rebuild cancels a run that is still getting ready, and the run controls know', async () => {
  const neverReady = definePlugin({
    run: { prepare: () => new Promise<void>(() => undefined) },
  });
  const first = await startWithSnailProject([makeTestPlugin('camera', [], neverReady)]);
  const base = await first.rebuild({ ...WITH_SNAIL, chosen: ['logic', 'snail', 'camera'] });
  const { engine, kernel } = base;
  const run = connectRun({
    engine,
    messages: kernel.messages,
    readProject: () => base.program.read(),
    findBlock: (fullName) => base.programSetup.findBlock(fullName),
  });
  base.setRunner({ ...run, resume: () => undefined });

  void run.play();
  expect(canStop(run.read())).toBe(true);
  await base.rebuild(WITH_SNAIL);

  expect(canStop(run.read())).toBe(false);
});
