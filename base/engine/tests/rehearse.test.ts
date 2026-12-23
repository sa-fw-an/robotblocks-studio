import { defineBlock, definePlugin } from '@rbs/plugin-api';
import type { BlockId, EditStep, ProjectBlock } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { runHeadless } from '../src/index';
import type { Engine } from '../src/index';
import { makeLiveEngine, makeProject, makeRunParts, saidWithTimes } from './test-program';

const wait = (seconds: number, next?: BlockId): ProjectBlock => ({
  name: 'test.wait',
  slots: { seconds },
  next,
});

// start { say (seconds inside { the block `in1` and what follows it }), then the block `after` if there is one }
function measuring(inside: Record<BlockId, ProjectBlock>, after?: ProjectBlock) {
  return makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'say' } },
      say: { name: 'test.say', slots: { words: { block: 'm1' } }, next: after && 'after' },
      m1: { name: 'test.secondsInside', inside: { do: 'in1' } },
      ...inside,
      ...(after && { after }),
    },
    ['s1'],
  );
}

test('a Value measures the blocks in its mouth, and no run time passes', async () => {
  const project = measuring({ in1: wait(2, 'in2'), in2: wait(3) });

  const result = await runHeadless(makeRunParts(project), { seed: 1 });

  expect(result.errors).toEqual([]);
  expect(saidWithTimes(result.messages)).toEqual([[5, 0]]);
});

test('an empty mouth measures as nothing', async () => {
  const project = makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'say' } },
      say: { name: 'test.say', slots: { words: { block: 'm1' } } },
      m1: { name: 'test.secondsInside' },
    },
    ['s1'],
  );

  const result = await runHeadless(makeRunParts(project), { seed: 1 });

  expect(saidWithTimes(result.messages)).toEqual([[0, 0]]);
});

test('blocks in a measured mouth send no messages', async () => {
  const project = measuring({ in1: { name: 'test.say', slots: { words: 'hush' } } });

  const result = await runHeadless(makeRunParts(project), { seed: 1 });

  expect(saidWithTimes(result.messages)).toEqual([[0, 0]]);
});

test("a measured mouth leaves the thread's memory as it was", async () => {
  const project = measuring(
    { in1: { name: 'test.setMood', slots: { mood: 'angry' } } },
    { name: 'test.sayMemory' },
  );

  const result = await runHeadless(makeRunParts(project), { seed: 1 });

  expect(saidWithTimes(result.messages)[1]?.[0]).toMatchObject({ mood: 'calm' });
});

test('a measured mouth leaves shared memory as it was', async () => {
  const project = measuring({ in1: { name: 'test.addToTotal' } }, { name: 'test.addToTotal' });

  const result = await runHeadless(makeRunParts(project), { seed: 1 });

  expect(saidWithTimes(result.messages)[1]?.[0]).toBe(1);
});

test('a mouth that never ends turns the Value red', async () => {
  const project = measuring({
    in1: { name: 'test.forever', inside: { do: 'in2' } },
    in2: wait(1),
  });

  const result = await runHeadless(makeRunParts(project), { seed: 1 });

  expect(result.errors[0]?.data).toMatchObject({ code: 'neverEnds' });
});

test('a block that fails in a measured mouth is the one that turns red', async () => {
  const project = measuring({ in1: { name: 'test.fail' } });

  const result = await runHeadless(makeRunParts(project), { seed: 1 });

  expect(result.errors[0]?.data).toMatchObject({ block: 'in1', code: 'testFailed' });
});

test('a measured mouth can hold another measuring Value', async () => {
  const project = measuring({
    in1: { name: 'test.wait', slots: { seconds: { block: 'm2' } } },
    m2: { name: 'test.secondsInside', inside: { do: 'in2' } },
    in2: wait(4),
  });

  const result = await runHeadless(makeRunParts(project), { seed: 1 });

  expect(saidWithTimes(result.messages)).toEqual([[4, 0]]);
});

test('while playing, what a measured mouth books is recorded, not played, and its edits are dropped', async () => {
  const played: string[] = [];
  const holder: { engine?: Engine } = {};
  const step: EditStep = { label: 'beep', source: 'run', changes: [], focus: [] };
  const beeper = definePlugin({
    blocks: [
      defineBlock({
        name: 'beep',
        palette: 'test',
        shape: 'command',
        run(ctx) {
          ctx.program.apply(step);
          if (holder.engine?.isRendering() === true) {
            holder.engine.record({ name: 'beeper.beep', runTime: ctx.now(), data: 1 });
          } else {
            played.push(ctx.block);
          }
        },
      }),
    ],
  });
  const project = measuring({ in1: { name: 'beeper.beep' } }, { name: 'beeper.beep' });
  const parts = makeRunParts(project, [{ name: 'beeper', contents: beeper }]);
  const applied: EditStep[] = [];
  const apiFor: typeof parts.apiFor = (plugin) => {
    const api = parts.apiFor(plugin);
    return { ...api, program: { ...api.program, apply: (made) => applied.push(made) } };
  };
  const { engine, clock } = makeLiveEngine({ ...parts, apiFor });
  holder.engine = engine;

  await engine.play(1);
  clock.advance(1);

  expect(played).toEqual(['after']);
  expect(applied).toHaveLength(1);
  expect(engine.isRendering()).toBe(false);
});
