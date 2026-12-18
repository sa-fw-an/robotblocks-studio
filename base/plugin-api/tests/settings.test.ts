import { expect, test } from 'vitest';
import { choicesNow } from '../src/settings';
import type { Project } from '../src/project';

const EMPTY: Project = {
  format: 1,
  id: 'p',
  title: '',
  created: '',
  modified: '',
  app: '',
  plugins: [],
  settings: {},
  pluginData: { sea: ['conch', 'round'] },
  assets: [],
  stacks: [],
  blocks: {},
};

const SHELL = {
  name: 'shell',
  label: 'sea.shell',
  scope: 'project',
  type: 'choice',
  default: 'round',
  choices: ['round', 'spiral'],
} as const;

test('a choice setting without added choices has only its fixed ones', () => {
  expect(choicesNow(SHELL, EMPTY)).toEqual(['round', 'spiral']);
});

test('choices the plugin adds from the project come after the fixed ones, each once', () => {
  const shell = {
    ...SHELL,
    moreChoices: (project: Project) => {
      const names = project.pluginData.sea;
      return Array.isArray(names) ? names.filter((name) => typeof name === 'string') : [];
    },
  };

  expect(choicesNow(shell, EMPTY)).toEqual(['round', 'spiral', 'conch']);
});
