// @vitest-environment happy-dom
import * as THREE from 'three';
import { expect, test, vi } from 'vitest';
import { startFilm } from '../film/start-film';

const drawPicture = vi.hoisted(() => vi.fn());

// No test browser has 3D, so a stand-in renderer and picture count the drawings of an empty world.
vi.mock('three', async (importOriginal) => ({
  ...(await importOriginal<typeof THREE>()),
  WebGLRenderer: class {
    shadowMap = {};
    domElement = document.createElement('canvas');
    dispose = () => undefined;
    forceContextLoss = () => undefined;
  },
}));
vi.mock('../film/picture', () => ({
  makePicture: () => ({ draw: drawPicture, resize: () => undefined, dispose: () => undefined }),
}));
vi.mock('../film/sky', () => ({
  makeSkyLight: () => ({ update: () => undefined, dispose: () => undefined }),
}));
vi.mock('../film/world', () => ({ buildWorld: () => ({}) }));
vi.mock('../film/world-update', () => ({ updateWorld: () => undefined }));
vi.mock('../film/story', () => ({
  buildStory: () => ({ walk: { path: new THREE.LineCurve3() } }),
  updateStory: () => undefined,
  updateWindows: () => undefined,
}));

test('the still film is drawn again when the window changes size, which clears its canvas', () => {
  const film = startFilm(document.createElement('div'), { blockLabels: [], titleLines: [] }, true);
  expect(drawPicture).toHaveBeenCalledTimes(1);

  window.dispatchEvent(new Event('resize'));

  expect(drawPicture).toHaveBeenCalledTimes(2);
  film.stop();
});
