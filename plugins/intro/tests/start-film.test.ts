// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import { startFilm } from '../film/start-film';

const WORDS = { blockLabels: ['start'], titleLines: ['Robot', 'Studio'] };

test('without 3D in the browser the film throws, so the intro can fall back to its still title', async () => {
  const host = document.createElement('div');

  await expect(startFilm(host, WORDS, false, () => Promise.resolve())).rejects.toThrow(
    'Error creating WebGL context',
  );
  expect(host.querySelector('canvas')).toBeNull();
});
