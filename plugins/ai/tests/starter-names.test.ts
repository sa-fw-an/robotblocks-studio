import type { Project } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { starterNames } from '../starter-names';
import { MELODY } from './test-project';

// A project with one block of each of these names.
function projectWith(...names: string[]): Project {
  const blocks = Object.fromEntries(names.map((name, index) => [`b${index}`, { name }]));
  return { ...MELODY, blocks };
}

test('a project with nothing but a start block gets ideas to begin with', () => {
  expect(starterNames(projectWith('logic.start'), false)).toEqual([
    'firstTune',
    'firstDrawing',
    'ideas',
  ]);
});

test('a tune with no drums gets the drum beat starter, and one with drums does not', () => {
  expect(starterNames(projectWith('music.note'), false)).toEqual([
    'hint',
    'explain',
    'beat',
    'next',
  ]);
  expect(starterNames(projectWith('music.note', 'drums.play-drum'), false)).toEqual([
    'hint',
    'explain',
    'next',
  ]);
});

test('a project with a failed block gets Fix it, right after the hint', () => {
  expect(starterNames(projectWith('turtle.forward'), true)).toEqual([
    'hint',
    'fix',
    'explain',
    'drawing',
  ]);
});
