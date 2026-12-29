import { expect, test } from 'vitest';
import type { Project } from '@rbs/plugin-api';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';
import { scoreRubric } from '../rubric-scores';

const AREAS: Record<string, string> = {
  'music.note': 'rhythm',
  'music.pitch': 'pitch',
  'logic.repeat': 'flow',
  'tools.tool': 'none',
  'cook.stir': 'cooking',
};

function projectOf(names: string[]): Project {
  const blocks = Object.fromEntries(names.map((name, index) => [`b${String(index)}`, { name }]));
  return { ...EMPTY_PROJECT, blocks };
}

test('each area counts its different kinds of block, and a block of no area, or of an unknown one, counts for none', () => {
  const project = projectOf([
    'music.note',
    'music.note',
    'music.pitch',
    'logic.repeat',
    'tools.tool',
    'cook.stir',
    'other.thing',
  ]);

  const scores = scoreRubric(project, (name) => AREAS[name]);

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
