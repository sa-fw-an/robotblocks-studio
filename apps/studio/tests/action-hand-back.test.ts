import { runHeadless } from '@rbs/engine';
import type { Project } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { block, noteOf, projectText, withPlug } from './music-rhythm-project';
import type { TestBlock } from './music-rhythm-project';
import { printedTexts, runStacks } from './music-rhythm-timing';
import { openProject, startTestBase } from './test-base';

// Runs `inner` only the first time, so the action `again` running itself once doesn't go on.
function firstTimeOnly(inner: TestBlock): TestBlock {
  const isFirst = withPlug(
    block('logic.less', { right: 1 }),
    'left',
    block('logic.get', { name: 'count' }),
  );
  return withPlug(
    block('logic.if', {}, [block('logic.change-by', { name: 'count' }), inner]),
    'test',
    isFirst,
  );
}

const MAIN = [
  block('logic.set', { name: 'count', value: 0 }),
  block('logic.do', { name: 'again' }),
];
const PRINT_Z = { z: [block('logic.print', { value: 'z' })] };

test('an on-every-note run of the action still runs its last do', async () => {
  const again = [firstTimeOnly(noteOf('1/4')), block('logic.do', { name: 'z' })];
  const { messages } = await runStacks(
    [[block('music.on-every-note', { action: 'again' }), ...MAIN]],
    { again, ...PRINT_Z },
  );

  expect(printedTexts(messages)).toEqual(['z', 'z']);
});

test('a run-block run of the action still runs its last do', async () => {
  const again = [
    firstTimeOnly(block('program-blocks.run-block')),
    block('logic.do', { name: 'z' }),
  ];
  // The test made this text itself, so it is a project.
  const project = JSON.parse(projectText([MAIN], { again, ...PRINT_Z })) as Project;
  const ids = Object.keys(project.blocks);
  const actionTop = ids.find((id) => {
    const found = project.blocks[id];
    return found?.name === 'logic.action' && found.slots?.name === 'again';
  });
  const runBlock = ids.find((id) => project.blocks[id]?.name === 'program-blocks.run-block');
  if (actionTop === undefined || runBlock === undefined) throw new Error('blocks missing');
  project.blocks[runBlock] = { name: 'program-blocks.run-block', slots: { block: actionTop } };
  const base = await startTestBase(['logic', 'program-blocks']);
  openProject(base, JSON.stringify(project));

  const result = await runHeadless(base.runParts, { seed: 1 });

  expect(result.errors).toEqual([]);
  expect(printedTexts(result.messages)).toEqual(['z', 'z']);
});
