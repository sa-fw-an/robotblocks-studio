import { defineBlock, definePlugin } from '@rbs/plugin-api';
import type { Change, EditStep, Project } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { runHeadless } from '../src/index';
import { makeApi, makeProject } from './test-program';
import { testPlugin } from './test-plugin';

// A block that asks for the edit step its `remove` slot names: take away that block, or move nothing.
const editor = definePlugin({
  blocks: [
    defineBlock({
      name: 'edit',
      palette: 'test',
      shape: 'command',
      slots: { remove: { type: 'text', default: '' } },
      run(ctx, { remove }) {
        const block = ctx.program.read().blocks[remove];
        const changes: Change[] =
          block === undefined ? [] : [{ kind: 'removeBlock', id: remove, block }];
        ctx.program.apply({ label: 'edit', source: 'user', changes, focus: [] });
      },
    }),
  ],
});

function runWith(project: Project) {
  const applied: EditStep[] = [];
  const api = makeApi(() => project);
  const parts = {
    plugins: [
      { name: 'test', contents: testPlugin },
      { name: 'editor', contents: editor },
    ],
    readProject: () => project,
    apiFor: () => ({
      ...api,
      program: { ...api.program, apply: (step: EditStep) => applied.push(step) },
    }),
  };
  return { applied, run: () => runHeadless(parts, { seed: 1 }) };
}

test("a running block's edit steps are the run's, whatever source it names", async () => {
  const { applied, run } = runWith(
    makeProject({ s1: { name: 'test.start', inside: { do: 'e1' } }, e1: { name: 'editor.edit' } }, [
      's1',
    ]),
  );

  await run();

  expect(applied.map((step) => step.source)).toEqual(['run']);
});

test('"can\'t remove a block that is running": the edit fails on the editing block, and nothing changes', async () => {
  const { applied, run } = runWith(
    makeProject(
      {
        s1: { name: 'test.start', inside: { do: 'e1' } },
        e1: { name: 'editor.edit', slots: { remove: 'e1' } },
      },
      ['s1'],
    ),
  );

  const result = await run();

  expect(applied).toEqual([]);
  expect(result.errors).toMatchObject([{ data: { block: 'e1', code: 'runningBlock' } }]);
});

test('a block that is not running can be removed', async () => {
  const { applied, run } = runWith(
    makeProject(
      {
        s1: { name: 'test.start', inside: { do: 'e1' } },
        e1: { name: 'editor.edit', slots: { remove: 'x1' } },
        x1: { name: 'test.say' },
      },
      ['s1', 'x1'],
    ),
  );

  await run();

  expect(applied.map((step) => step.changes[0]?.kind)).toEqual(['removeBlock']);
});

test('one run may make at most 5,000 edits; past that the editing block fails', async () => {
  const { applied, run } = runWith(
    makeProject(
      {
        s1: { name: 'test.start', inside: { do: 'r1' } },
        r1: { name: 'test.repeat', slots: { times: 5001 }, inside: { do: 'e1' } },
        e1: { name: 'editor.edit' },
      },
      ['s1'],
    ),
  );

  const result = await run();

  expect(applied).toHaveLength(5000);
  expect(result.errors).toMatchObject([{ data: { block: 'e1', code: 'tooManyEdits' } }]);
});
