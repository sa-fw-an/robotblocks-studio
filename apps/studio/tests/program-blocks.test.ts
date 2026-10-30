import { runHeadless } from '@rbs/engine';
import { expect, test } from 'vitest';
import { block, projectText, withPlug } from './music-rhythm-project';
import { openProject, startTestBase } from './test-base';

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

test('a program block may not delete a block that is running', async () => {
  const base = await startTestBase(['logic', 'program-blocks']);
  openProject(base, projectText([[block('program-blocks.delete-block', { block: 'b0' })]]));

  const result = await runHeadless(base.runParts, { seed: 1 });

  expect(result.errors.map((message) => message.data)).toMatchObject([{ code: 'runningBlock' }]);
});
