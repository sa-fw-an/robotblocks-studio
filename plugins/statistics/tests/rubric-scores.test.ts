import { expect, test } from 'vitest';
import type { Project } from '@rbs/plugin-api';
import { scoreRubric } from '../rubric-scores';

const PALETTES: Record<string, string> = {
  'music.note': 'music.rhythm',
  'music.pitch': 'music.pitch',
  'turtle.forward': 'turtle.graphics',
  'logic.repeat': 'logic.flow',
};

function projectOf(names: string[]): Project {
  const blocks = Object.fromEntries(names.map((name, index) => [`b${String(index)}`, { name }]));
  return {
    format: 1,
    id: 'p',
    title: '',
    created: '',
    modified: '',
    app: '',
    plugins: [],
    settings: {},
    pluginData: {},
    assets: [],
    stacks: [],
    blocks,
  };
}

test('each area counts the different kinds of block from its palettes, not how many of each', () => {
  const project = projectOf([
    'music.note',
    'music.note',
    'music.pitch',
    'logic.repeat',
    'other.thing',
  ]);

  const scores = scoreRubric(project, (name) => PALETTES[name]);

  expect(scores.map(({ area, kinds }) => `${area}:${String(kinds)}`)).toEqual([
    'rhythm:1',
    'pitch:1',
    'tone:0',
    'mouse:0',
    'pen:0',
    'number:0',
    'flow:1',
    'action:0',
    'sensors:0',
    'media:0',
    'mice:0',
  ]);
});
