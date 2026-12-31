import { runHeadless } from '@rbs/engine';
import { expect, test } from 'vitest';
import { block, projectText, withPlug } from './music-rhythm-project';
import { blockNamed, openProject, playFrom, printedLines, startTestBase } from './test-base';

// The made block's id waits in a variable, as in the RobotBlocks Studio Demo example.
function withBox(made: ReturnType<typeof block>) {
  return withPlug(made, 'block', block('logic.get', { name: 'box' }));
}

const NOTE_MAKER = [
  withPlug(
    block('logic.set', { name: 'box' }),
    'value',
    block('program-blocks.make-block', { name: 'note', inputs: ['mi', 4, 8] }),
  ),
  withBox(block('program-blocks.run-block')),
  withBox(block('program-blocks.delete-block')),
];

test('a running program makes a note block, plays it, then deletes it', async () => {
  const base = await startTestBase(['logic', 'sound', 'music', 'program-blocks']);
  openProject(base, projectText([NOTE_MAKER]));
  const before = base.program.read();

  const result = await runHeadless(base.runParts, { seed: 1 });

  expect(result.errors).toEqual([]);
  const played = result.messages.filter((message) => message.name === 'music.notePlayed');
  expect(played).toHaveLength(1);
  expect(base.program.read().blocks).toEqual(before.blocks);
});

test("Blocks from program-blocks change the project while running: each change is an edit step; one run's changes undo as one step", async () => {
  const base = await startTestBase(['logic', 'sound', 'music', 'program-blocks']);
  const maker = withPlug(
    block('logic.print'),
    'value',
    block('program-blocks.make-block', { name: 'silence' }),
  );
  openProject(base, projectText([[maker, maker]]));
  const before = base.program.read();

  await runHeadless(base.runParts, { seed: 1 });
  expect(base.program.read().stacks).toHaveLength(before.stacks.length + 2);

  base.program.undo();
  expect(base.program.read()).toEqual(before);
});

test('playing from a block leaves the project alone, though the way there makes blocks', async () => {
  const base = await startTestBase(['logic', 'sound', 'music', 'program-blocks']);
  const maker = withPlug(
    block('logic.print'),
    'value',
    block('program-blocks.make-block', { name: 'silence' }),
  );
  openProject(base, projectText([[maker, block('logic.wait', { seconds: 1 })]]));
  const before = structuredClone(base.program.read());

  await playFrom(base, blockNamed(base, 'logic.wait'), false);

  expect(base.program.read()).toEqual(before);
});

test('a program block may not delete a block that is running', async () => {
  const base = await startTestBase(['logic', 'program-blocks']);
  openProject(base, projectText([[block('program-blocks.delete-block', { block: 'b0' })]]));

  const result = await runHeadless(base.runParts, { seed: 1 });

  expect(result.errors.map((message) => message.data)).toMatchObject([{ code: 'runningBlock' }]);
});

test('a running program deletes a value block plugged into a slot, and undo brings it back', async () => {
  const base = await startTestBase(['logic', 'program-blocks']);
  const print = withPlug(block('logic.print'), 'value', block('logic.pi'));
  openProject(base, projectText([[block('program-blocks.delete-block', { block: 'b3' }), print]]));
  const before = base.program.read();
  expect(before.blocks.b3?.name).toBe('logic.pi');

  await runHeadless(base.runParts, { seed: 1 });

  expect(base.program.read().blocks.b3).toBeUndefined();
  expect(base.program.read().blocks.b2?.slots).toEqual({ value: null });
  base.program.undo();
  expect(base.program.read()).toEqual(before);
});

test('a block moved out of its stack while running takes the blocks below it along', async () => {
  const base = await startTestBase(['logic', 'program-blocks']);
  const move = block('program-blocks.move-block', { block: 'b2', x: 300, y: 200 });
  const words = ['one', 'two'].map((value) => block('logic.print', { value }));
  openProject(base, projectText([[move, ...words]]));

  const result = await runHeadless(base.runParts, { seed: 1 });

  const project = base.program.read();
  expect(result.errors).toEqual([]);
  expect(project.stacks.at(-1)).toEqual({ top: 'b2', x: 300, y: 200 });
  expect(project.blocks.b1?.next).toBeUndefined();
  expect(project.blocks.b2?.next).toBe('b3');
});

test('run block runs an action by its name', async () => {
  const base = await startTestBase(['logic', 'program-blocks']);
  const run = block('program-blocks.run-block', { block: 'greet' });
  openProject(base, projectText([[run]], { greet: [block('logic.print', { value: 'hello' })] }));

  const result = await runHeadless(base.runParts, { seed: 1 });

  expect(result.errors).toEqual([]);
  expect(printedLines(result.messages)).toEqual(['hello']);
});

test('run block passes over a value block with the same name', async () => {
  const base = await startTestBase(['logic', 'sound', 'music', 'program-blocks']);
  const printVolume = withPlug(block('logic.print'), 'value', block('music.volume'));
  const run = block('program-blocks.run-block', { block: 'volume' });
  openProject(base, projectText([[printVolume, run]]));

  const result = await runHeadless(base.runParts, { seed: 1 });

  expect(result.errors).toMatchObject([{ data: { code: 'noBlockNamed' } }]);
});
