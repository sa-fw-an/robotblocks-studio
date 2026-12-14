import type { Project } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { replaceStacksStep } from '../../../plugins/code/code-step';
import { readCode } from '../../../plugins/code/read-code';
import { CANT_SHOW_MARK, writeCode } from '../../../plugins/code/write-code';
import { everyShapeProject } from '../../../plugins/code/tests/every-shape';
import { readExampleFile, readExampleList } from './example-base';
import { startTestBase } from './test-base';
import type { TestBase } from './test-base';

const OWNERS = ['logic', 'stage', 'turtle', 'sound', 'music', 'drums'];

function codeOf(project: Project): string {
  return writeCode(project, "can't show")
    .map((line) => line.text)
    .join('\n');
}

// Reads the project's own code back and swaps its stacks for the blocks read, as Make blocks does.
function makeBlocksFromCode(base: TestBase): void {
  const read = readCode(codeOf(base.program.read()));
  if ('problem' in read) throw read.problem;
  base.program.apply(replaceStacksStep(base.program.read(), read.stacks, 'code.steps.makeBlocks'));
}

function openProjectData(base: TestBase, project: Project): void {
  base.program.open(JSON.stringify(project));
}

test('code made into blocks in the real program writes the same code again, and one undo brings the old blocks back', async () => {
  const base = await startTestBase(OWNERS);
  openProjectData(base, everyShapeProject());
  const before = base.program.read();

  makeBlocksFromCode(base);
  expect(codeOf(base.program.read())).toBe(codeOf(before));
  base.program.undo();

  expect(base.program.read()).toEqual(before);
});

test('every example the code view can show fully goes from blocks to code to blocks and back to the same code', async () => {
  const base = await startTestBase(OWNERS);
  const shown = readExampleList().filter((example) => {
    base.program.open(readExampleFile(example.file));
    const code = codeOf(base.program.read());
    if (code.includes(CANT_SHOW_MARK)) return false;
    makeBlocksFromCode(base);
    expect({ example: example.file, code: codeOf(base.program.read()) }).toEqual({
      example: example.file,
      code,
    });
    return true;
  });

  expect(shown.length).toBeGreaterThanOrEqual(19);
});
