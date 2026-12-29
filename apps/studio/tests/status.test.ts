import { expect, test } from 'vitest';
import status from '../../../plugins/status/main';
import { openProject, readTestFile, startTestBase } from './test-base';

test('music gives a status field for each value block in the palette’s Status', async () => {
  const base = await startTestBase(['logic', 'stage', 'turtle', 'music', 'tools', 'status']);
  openProject(base, readTestFile('projects/do-re-mi.json'));
  await base.engine.play(1);
  base.clock.advance(0);
  const [thread] = base.kernel.apiFor('status').engine.listThreads();

  const prints = status.templates?.[0]?.block.inside?.do ?? [];
  const names = prints.map(({ plugged }) => plugged?.value?.name);
  expect(names).toHaveLength(5);
  expect(Object.keys(thread?.fields ?? {})).toEqual(expect.arrayContaining(names));
});
