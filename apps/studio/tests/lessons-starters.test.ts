import { expect, test } from 'vitest';
import { isLessonDone } from '../../../plugins/lessons/checks/check-lesson';
import { LESSONS } from '../../../plugins/lessons/lessons';
import { openLessonStep } from '../../../plugins/lessons/open-lesson';
import { catalog } from '../src/catalog';
import { startTestBase } from './test-base';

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
