import { runHeadless } from '@rbs/engine';
import { expect, test } from 'vitest';
import { isLessonDone } from '../../../plugins/lessons/checks/check-lesson';
import { LESSONS } from '../../../plugins/lessons/lessons';
import { openLessonStep } from '../../../plugins/lessons/open-lesson';
import { LEVEL_7 } from '../../../plugins/lessons/starters/level-7';
import { addStack, fromStarter, snapIn } from '../../../plugins/lessons/tests/checks-projects';
import { catalog } from '../src/catalog';
import { openProject, startTestBase } from './test-base';

const EVERY_PLUGIN = catalog.map((entry) => entry.info.name);

test('every lesson opens in the real program, replacing the blocks, and is not done before the learner starts', async () => {
  const base = await startTestBase(EVERY_PLUGIN);

  for (const lesson of LESSONS) {
    base.program.apply(openLessonStep(base.program.read(), lesson));
    const project = base.program.read();

    expect(Object.keys(project.blocks).sort()).toEqual(Object.keys(lesson.starter.blocks).sort());
    expect(isLessonDone(project, lesson.check)).toBe(false);
  }
});

test('opening a lesson is one step that undo takes back', async () => {
  const base = await startTestBase(EVERY_PLUGIN);
  const [first, second] = LESSONS;
  if (first === undefined || second === undefined) throw new Error('No lessons');
  base.program.apply(openLessonStep(base.program.read(), first));

  base.program.apply(openLessonStep(base.program.read(), second));
  base.program.undo();

  expect(Object.keys(base.program.read().blocks).sort()).toEqual(
    Object.keys(first.starter.blocks).sort(),
  );
});

test('in lesson 7, a turtle that calls the setup action answers its signal without an error', async () => {
  const base = await startTestBase(EVERY_PLUGIN);
  const project = fromStarter(LEVEL_7);
  addStack(project, 'player', {
    name: 'logic.start',
    slots: { name: '0' },
    inside: { do: 'setup' },
  });
  project.blocks.setup = { name: 'logic.do', slots: { name: 'turtle setup' } };
  project.blocks.b30 = { ...project.blocks.b30, name: 'logic.start', inside: { do: 'b35' } };
  snapIn(project, ['b35']);
  openProject(base, JSON.stringify(project));

  const result = await runHeadless(base.runParts, { seed: 1 });

  const threads = result.messages.filter((message) => message.name === 'run.threadStarted');
  // Two starts, and the turtle's answer.
  expect(threads).toHaveLength(3);
  expect(result.errors).toEqual([]);
});
