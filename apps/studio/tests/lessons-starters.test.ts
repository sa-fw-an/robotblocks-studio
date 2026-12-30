import { runHeadless } from '@rbs/engine';
import { expect, test } from 'vitest';
import { isLessonDone } from '../../../plugins/lessons/checks/check-lesson';
import { LESSONS } from '../../../plugins/lessons/lessons';
import { openLesson } from '../../../plugins/lessons/open-lesson';
import { LEVEL_7 } from '../../../plugins/lessons/starters/level-7';
import { addStack, fromStarter, snapIn } from '../../../plugins/lessons/tests/checks-projects';
import { catalog } from '../src/catalog';
import { openProject, startTestBase } from './test-base';

const EVERY_PLUGIN = catalog.map((entry) => entry.info.name);

// The lessons plugin's api, in an app whose storage only opens the text it is given.
async function startWithLessons() {
  const base = await startTestBase(EVERY_PLUGIN);
  const opensNothing = () => Promise.reject(new Error('This storage opens nothing'));
  base.setStorage({
    saveFile: opensNothing,
    readFile: opensNothing,
    openAsNew: opensNothing,
    replaceOpen: (projectText) => {
      openProject(base, projectText);
      return Promise.resolve();
    },
  });
  return { base, api: base.kernel.apiFor('lessons') };
}

test('every lesson opens in the real program, replacing the blocks, and is not done before the learner starts', async () => {
  const { base, api } = await startWithLessons();

  for (const lesson of LESSONS) {
    await openLesson(api, lesson);
    const project = base.program.read();

    expect(Object.keys(project.blocks).sort()).toEqual(Object.keys(lesson.starter.blocks).sort());
    expect(isLessonDone(project, lesson.check)).toBe(false);
  }
});

test("a lesson has its own title, and none of the old project's settings", async () => {
  const { base, api } = await startWithLessons();
  const old = { ...base.program.read(), title: 'My long work', settings: { music: { bpm: 200 } } };
  openProject(base, JSON.stringify(old));
  const [lesson] = LESSONS;
  if (lesson === undefined) throw new Error('No lessons');

  await openLesson(api, lesson);

  expect(base.program.read().title).not.toBe('My long work');
  expect(base.program.read().settings).toEqual({});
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
