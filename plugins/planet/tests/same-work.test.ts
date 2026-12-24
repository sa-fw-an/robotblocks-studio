import type { Project, ProjectAsset } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';
import { isSameWork } from '../same-work';

function asset(id: string): ProjectAsset {
  return { id, name: id, type: 'image/png', size: 1, hash: id, file: `assets/${id}.png` };
}

function withAssets(...assets: ProjectAsset[]): Project {
  return { ...EMPTY_PROJECT, assets };
}

test('the same files in another order are the same work, and another file is not', () => {
  const [cat, dog] = [asset('cat'), asset('dog')];

  expect(isSameWork(withAssets(cat, dog), withAssets(dog, cat))).toBe(true);
  expect(isSameWork(withAssets(cat, dog), withAssets(cat))).toBe(false);
});
