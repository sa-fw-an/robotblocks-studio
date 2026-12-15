import { expect, test } from 'vitest';
import type { Project, ProjectBlock, Stack } from '@rbs/plugin-api';
import { copyBlocks, createProgram, pasteFragment, ProjectFileError } from '../src/index';
import { makePasteSetup, makeProject, makeSetup, makeSmallProgram } from './test-setup';

// A project of `count` loose print blocks, each a stack of its own.
function projectWithBlocks(count: number): Project {
  const blocks: Record<string, ProjectBlock> = {};
  const stacks: Stack[] = [];
  for (let index = 0; index < count; index += 1) {
    blocks[`p${String(index)}`] = { name: 'logic.print', slots: { words: 'hi' } };
    stacks.push({ top: `p${String(index)}`, x: 0, y: index * 40 });
  }
  return makeProject(blocks, stacks);
}

// start → repeat → print: three blocks.
function threeBlockFragment(): string {
  const { setup } = makeSetup();
  return copyBlocks(makeSmallProgram().program.read(), ['b1'], setup);
}

function problemOf(action: () => unknown): string | undefined {
  try {
    action();
  } catch (error) {
    if (error instanceof ProjectFileError) return error.problem;
    throw error;
  }
  return undefined;
}

test('a paste that would take the project over 50,000 blocks is refused', () => {
  const { setup } = makeSetup();
  const target = projectWithBlocks(49_998);

  const problem = problemOf(() =>
    pasteFragment(threeBlockFragment(), target, setup, makePasteSetup()),
  );

  expect(problem).toBe('tooManyBlocks');
});

test('a paste that brings the project to exactly 50,000 blocks is allowed', () => {
  const { setup } = makeSetup();
  const target = projectWithBlocks(49_997);

  const paste = pasteFragment(threeBlockFragment(), target, setup, makePasteSetup());

  expect(paste?.step.changes.filter((change) => change.kind === 'addBlock')).toHaveLength(3);
});

test('a merge over the block limit is refused and changes nothing', () => {
  const { setup } = makeSetup();
  const program = createProgram(setup, projectWithBlocks(49_999));
  const before = program.read();
  const other = JSON.stringify(makeSmallProgram().program.read());

  const problem = problemOf(() => program.merge(other, makePasteSetup()));

  expect(problem).toBe('tooManyBlocks');
  expect(program.read()).toBe(before);
  expect(program.canUndo()).toBe(false);
});

test('opening a project of more than 50,000 blocks is refused', () => {
  const { setup } = makeSetup();
  const program = createProgram(setup, projectWithBlocks(1));
  const tooBig = JSON.stringify(projectWithBlocks(50_001));

  expect(problemOf(() => program.open(tooBig))).toBe('tooManyBlocks');
});

test('an edit step that adds a block past 50,000 is refused and changes nothing', () => {
  const { setup } = makeSetup();
  const program = createProgram(setup, projectWithBlocks(50_000));
  const before = program.read();

  const problem = problemOf(() => {
    program.apply({
      label: 'Add',
      source: 'tool',
      changes: [
        { kind: 'addBlock', id: 'extra', block: { name: 'logic.print', slots: { words: 'hi' } } },
        { kind: 'addStack', index: 0, stack: { top: 'extra', x: 0, y: 0 } },
      ],
      focus: [],
    });
  });

  expect(problem).toBe('tooManyBlocks');
  expect(program.read()).toBe(before);
});
