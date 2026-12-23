import { expect, test } from 'vitest';
import { choicesNow } from '../src/settings';
import type { Project } from '../src/project';
import { EMPTY_PROJECT } from './empty-project';

const PROJECT: Project = { ...EMPTY_PROJECT, pluginData: { sea: ['conch', 'round'] } };

const SHELL = {
  name: 'shell',
  label: 'sea.shell',
  scope: 'project',
  type: 'choice',
  default: 'round',
  choices: ['round', 'spiral'],
} as const;

test('a choice setting without added choices has only its fixed ones', () => {
  expect(choicesNow(SHELL, PROJECT)).toEqual(['round', 'spiral']);
});

test('choices the plugin adds from the project come after the fixed ones, each once', () => {
  const shell = {
    ...SHELL,
    moreChoices: (project: Project) => {
      const names = project.pluginData.sea;
      return Array.isArray(names) ? names.filter((name) => typeof name === 'string') : [];
    },
  };

  expect(choicesNow(shell, PROJECT)).toEqual(['round', 'spiral', 'conch']);
});
