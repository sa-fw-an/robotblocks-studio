import { defineBlock, definePlugin } from '@rbs/plugin-api';
import type { Change, EditStep, Project } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { runHeadless } from '../src/index';
import { makeApi, makeLiveEngine, makeProject, makeRunParts } from './test-program';
import { testPlugin } from './test-plugin';

// A block that takes away the block its `remove` slot names, or unhooks the one in `unhook` from s1. With neither, its edit step is empty.
const editor = definePlugin({
  blocks: [
    defineBlock({
      name: 'edit',
      palette: 'test',
      shape: 'command',
      slots: { remove: { type: 'text', default: '' }, unhook: { type: 'text', default: '' } },
      run(ctx, { remove, unhook }) {
        const block = ctx.program.read().blocks[remove];
        const changes: Change[] =
          block === undefined ? [] : [{ kind: 'removeBlock', id: remove, block }];
        const place = { kind: 'mouth', mouth: 'do' } as const;
        if (unhook !== '') changes.push({ kind: 'setLink', parent: 's1', place, before: unhook });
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

test.each([
  ['removing', { remove: 'e1' }],
  ['unhooking', { unhook: 'e1' }],
])(
  '%s a block that is running fails on the editing block, and nothing changes',
  async (_way, slots) => {
    const { applied, run } = runWith(
      makeProject(
        {
          s1: { name: 'test.start', inside: { do: 'e1' } },
          e1: { name: 'editor.edit', slots },
        },
        ['s1'],
      ),
    );

    const result = await run();

    expect(applied).toEqual([]);
    expect(result.errors).toMatchObject([{ data: { block: 'e1', code: 'runningBlock' } }]);
  },
);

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

test('each Play may make its own 5,000 edits', async () => {
  const project = makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'r1' } },
      r1: { name: 'test.repeat', slots: { times: 3000 }, inside: { do: 'e1' } },
      e1: { name: 'editor.edit' },
    },
    ['s1'],
  );
  const parts = makeRunParts(project, [{ name: 'editor', contents: editor }]);
  const { engine, clock, messages } = makeLiveEngine(parts);

  for (const seed of [1, 2]) {
    await engine.play(seed);
    for (let second = 0; second < 100; second++) clock.advance(1);
  }

  const names = messages.map((message) => message.name);
  expect(names.filter((name) => name === 'run.finished')).toHaveLength(2);
  expect(names).not.toContain('run.blockFailed');
});
