import type { Project } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { MAX_SAVE_POINTS, withNewName, withNewSavePoint, withoutSavePoint } from '../save-point';
import type { SavePoint } from '../save-point';

const PROJECT: Project = {
  format: 1,
  id: 'p1',
  title: '',
  created: '',
  modified: '',
  app: '',
  plugins: [],
  settings: {},
  pluginData: {},
  assets: [],
  stacks: [],
  blocks: {},
};

function savePointNamed(name: string): SavePoint {
  return { id: name, name, made: '2026-12-14T10:00:00.000Z', project: PROJECT, files: {} };
}

test('a new save point goes first in the list', () => {
  const savePoints = withNewSavePoint([savePointNamed('old')], savePointNamed('new'));

  expect(savePoints.map((savePoint) => savePoint.name)).toEqual(['new', 'old']);
});

test('past the limit, the oldest save point is dropped', () => {
  const full = Array.from({ length: MAX_SAVE_POINTS }, (_unused, index) =>
    savePointNamed(`s${index}`),
  );

  const savePoints = withNewSavePoint(full, savePointNamed('newest'));

  expect(savePoints).toHaveLength(MAX_SAVE_POINTS);
  expect(savePoints[0]?.name).toBe('newest');
  expect(savePoints.at(-1)?.name).toBe(`s${MAX_SAVE_POINTS - 2}`);
});

test('renaming changes only that save point', () => {
  const savePoints = withNewName([savePointNamed('a'), savePointNamed('b')], 'b', 'chorus done');

  expect(savePoints.map((savePoint) => savePoint.name)).toEqual(['a', 'chorus done']);
});

test('deleting takes only that save point away', () => {
  const savePoints = withoutSavePoint([savePointNamed('a'), savePointNamed('b')], 'a');

  expect(savePoints.map((savePoint) => savePoint.name)).toEqual(['b']);
});
