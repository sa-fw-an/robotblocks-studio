import type { Project } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';
import info from '../plugin';
import { upgrades } from '../upgrades';

function oldProject(): Project {
  // Its own settings, since the upgrade writes into them.
  return {
    ...EMPTY_PROJECT,
    title: 'Old',
    settings: {},
    plugins: [{ name: 'turtle', version: 1 }],
  };
}

test('upgrading to version 2 turns the wrap setting off, so an old project still stops at the edges', () => {
  const project = oldProject();

  for (const step of upgrades) step.run(project);

  expect(project.settings).toEqual({ turtle: { wrapAtEdges: false } });
});

test('the turtle plugin is at version 2, so a project saved today skips that upgrade', () => {
  expect(info.version).toBe(2);
});
