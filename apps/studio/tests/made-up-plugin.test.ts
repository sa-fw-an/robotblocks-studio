// @vitest-environment happy-dom
import { listPalettes, makeFindText } from '@rbs/app';
import { defineBlock, definePlugin } from '@rbs/plugin-api';
import type { PluginMemory } from '@rbs/plugin-api';
import { renderHook } from '@testing-library/react';
import { beforeAll, expect, test } from 'vitest';
import type { CodeService } from '../../../plugins/code/services';
import { useStatistics } from '../../../plugins/statistics/tools/use-statistics';
import { askServer } from './ask-server';
import { makeTestPlugin, startTestBase } from './test-base';
import type { TestBase } from './test-base';

// A plugin nobody has heard of. The tests here fail when some other place needs to be told about a new one.
const pot: PluginMemory<{ held: number }> = {
  thread: { held: 0 },
  statusFields: ({ held }) => ({ spoons: held }),
};
const spoons = defineBlock({
  name: 'spoons',
  palette: 'cooking',
  shape: 'value',
  gives: 'number',
  run: (ctx) => ctx.memory(pot).held,
});
const stir = defineBlock({
  name: 'stir',
  palette: 'cooking',
  shape: 'command',
  slots: { times: { type: 'number', default: 2 } },
  *run(ctx, { times }) {
    ctx.memory(pot).held = times;
    yield* ctx.wait(1);
  },
});
const kitchen = definePlugin({
  blocks: [stir, spoons],
  palettes: [{ name: 'cooking', color: 'logic.flow', area: 'rhythm' }],
  memory: pot,
});
const WORDS = {
  title: 'Kitchen',
  description: 'Cook with blocks.',
  palettes: { cooking: 'Cooking' },
  stir: {
    label: 'stir',
    help: 'Stirs the pot.',
    searchWords: 'mix whisk',
    slots: { times: 'times' },
  },
  spoons: { label: 'spoons', help: 'How many spoons are in the pot.' },
};
const CODE = `async function stack1(mouse) {
  await mouse.start('', async () => {
    await mouse.stir(5);
    await mouse.print(mouse.spoons());
  });
}`;

let base: TestBase;
let code: CodeService;

beforeAll(async () => {
  const plugins = ['logic', 'code', 'statistics', 'status', 'tools', 'kitchen'];
  base = await startTestBase(plugins, [makeTestPlugin('kitchen', ['logic'], kitchen)]);
  base.setWords(makeFindText({ kitchen: WORDS }, {}));
  code = base.kernel.apiFor('code').services.get<CodeService>('code');
  expect(code.put(CODE, 'replace')).toBeUndefined();
});

test('the palettes show its blocks', () => {
  const group = listPalettes(base.kernel, makeFindText({ kitchen: WORDS }, {}), () => true).find(
    ({ plugin }) => plugin === 'kitchen',
  );

  expect(group?.palettes[0]?.entries.map(({ fullName }) => fullName)).toEqual([
    'kitchen.stir',
    'kitchen.spoons',
  ]);
});

test('its blocks are read from code, saved, opened and written as the same code', () => {
  const { problems } = base.program.check(base.program.save());

  expect(problems).toEqual([]);
  expect(code.write()).toContain('await mouse.stir(5)');
  expect(code.write()).toContain('mouse.print(mouse.spoons())');
});

test('the server is told all about its blocks, and takes a program that uses them', () => {
  const plugins = code.listPlugins();
  const { read, problems } = askServer([{ plugins, offPlugins: [] }], [CODE]);

  expect(read[0]?.plugins.find(({ name }) => name === 'kitchen')).toMatchObject({
    title: 'Kitchen',
    description: 'Cook with blocks.',
    blocks: [
      { code: 'stir(times)', help: 'Stirs the pot.', searchWords: 'mix whisk' },
      { code: 'spoons()', help: 'How many spoons are in the pot.' },
    ],
  });
  expect(problems).toEqual(['']);
});

test('Status shows its field and Statistics counts its blocks for their area', async () => {
  await base.engine.play(1);
  base.clock.advance(0);
  const [thread] = base.kernel.apiFor('status').engine.listThreads();
  const { result } = renderHook(() => useStatistics(base.kernel.apiFor('statistics')));
  const { rubric, bars } = result.current.statistics;

  expect(thread?.fields['kitchen.spoons']).toBe(5);
  expect(rubric.find(({ area }) => area === 'rhythm')?.kinds).toBe(2);
  expect(bars).toContainEqual({ plugin: 'kitchen', title: 'Kitchen', count: 2 });
});
