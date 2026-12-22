import { runHeadless } from '@rbs/engine';
import { expect, test } from 'vitest';
import { block, projectText, withPlug } from './music-rhythm-project';
import { openProject, printedLines, startTestBase } from './test-base';

// projectText names its start stacks "voice 1", "voice 2" and so on.
const FIRST = 'voice 1';

function printOf(valueBlock: string, slots = {}) {
  return withPlug(block('logic.print'), 'value', block(valueBlock, slots));
}

async function runStacks(...stacks: Parameters<typeof projectText>[0]) {
  const base = await startTestBase([
    'logic',
    'sound',
    'music',
    'stage',
    'turtle',
    'data',
    'ensemble',
  ]);
  openProject(base, projectText(stacks));
  const result = await runHeadless(base.runParts, { seed: 1 });
  expect(result.errors).toEqual([]);
  return { printed: printedLines(result.messages), project: base.program.read() };
}

test('an ensemble program reads, moves and drives another turtle with no screen', async () => {
  const { printed } = await runStacks(
    [block('turtle.forward', { steps: 100 }), block('data.push', { value: 'sol' })],
    [
      block('logic.wait', { seconds: 1 }),
      printOf('ensemble.name'),
      printOf('ensemble.thread-count'),
      printOf('ensemble.nth-thread', { number: 1 }),
      printOf('ensemble.thread-y', { name: FIRST }),
      block('ensemble.as-thread', { name: FIRST }, [block('turtle.forward', { steps: 50 })]),
      printOf('ensemble.thread-y', { name: FIRST }),
      printOf('turtle.y'),
      printOf('ensemble.thread-heap', { name: FIRST, index: 1 }),
      block('ensemble.set-thread-xy', { name: FIRST, x: 0, y: -20 }),
      block('ensemble.set-thread-color', { color: 30 }),
      printOf('ensemble.thread-y', { name: FIRST }),
    ],
  );

  expect(printed).toEqual(['voice 2', '2', 'voice 1', '100', '150', '0', 'sol', '-20']);
});

test('new turtle adds a named start stack to the project, and it runs', async () => {
  const { printed, project } = await runStacks(
    [
      block('ensemble.new-thread', { name: 'Gamera' }),
      printOf('ensemble.thread-count'),
      printOf('ensemble.thread-exists', { name: 'Gamera' }),
    ],
    [block('logic.wait', { seconds: 1 }), printOf('ensemble.thread-y', { name: 'Gamera' })],
  );

  expect(printed).toEqual(['3', 'yes', '0']);
  const newTop = project.stacks.at(-1)?.top ?? '';
  expect(project.blocks[newTop]).toEqual({ name: 'logic.start', slots: { name: 'Gamera' } });
});

test('heap blocks inside as-thread use the heap of the turtle this thread drives', async () => {
  const { printed } = await runStacks(
    [block('data.push', { value: 'sol' })],
    [
      block('logic.wait', { seconds: 1 }),
      block('ensemble.as-thread', { name: FIRST }, [block('data.push', { value: 'la' })]),
      printOf('ensemble.thread-heap', { name: FIRST, index: 2 }),
      printOf('data.length'),
    ],
  );

  expect(printed).toEqual(['la', '0']);
});

test("a finished turtle's pitch number, notes played and note value are still its last ones", async () => {
  const la = block('music.pitch', { pitch: { name: 'la', octave: 4 } });
  const { printed } = await runStacks(
    [block('music.note', { value: '1/8' }, [la])],
    [
      block('logic.wait', { seconds: 5 }),
      printOf('ensemble.thread-pitch', { name: FIRST }),
      printOf('ensemble.thread-notes-played', { name: FIRST }),
      printOf('ensemble.thread-note-value', { name: FIRST }),
    ],
  );

  expect(printed).toEqual(['9', '0.125', '0.125']);
});
