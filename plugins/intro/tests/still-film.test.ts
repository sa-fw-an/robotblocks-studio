// @vitest-environment happy-dom
import * as THREE from 'three';
import { afterEach, expect, test, vi } from 'vitest';
import { startFilm } from '../film/start-film';

const drawPicture = vi.hoisted(() => vi.fn());
const giveUpContext = vi.hoisted(() => vi.fn());

// No test browser has 3D, so a stand-in renderer and picture count the drawings of an empty world.
vi.mock('three', async (importOriginal) => ({
  ...(await importOriginal<typeof THREE>()),
  WebGLRenderer: class {
    shadowMap = {};
    domElement = document.createElement('canvas');
    dispose = () => undefined;
    forceContextLoss = giveUpContext;
  },
}));
vi.mock('../film/picture', () => ({
  makePicture: () => ({ draw: drawPicture, resize: () => undefined }),
}));
vi.mock('../film/sky', () => ({
  makeSkyLight: () => ({ update: () => undefined }),
}));
vi.mock('../film/world', () => ({ buildWorld: () => Promise.resolve({}) }));
vi.mock('../film/world-update', () => ({ updateWorld: () => undefined }));
vi.mock('../film/story', () => ({
  buildStory: () => ({ walk: { path: new THREE.LineCurve3() } }),
  updateStory: () => undefined,
  updateWindows: () => undefined,
}));

const NO_WORDS = { blockLabels: [], titleLines: [] };

afterEach(() => {
  drawPicture.mockClear();
  giveUpContext.mockClear();
});

test('the still film is drawn again when the window changes size, which clears its canvas', async () => {
  const film = await startFilm(document.createElement('div'), NO_WORDS, true, () =>
    Promise.resolve(),
  );
  expect(drawPicture).toHaveBeenCalledTimes(1);

  window.dispatchEvent(new Event('resize'));

  expect(drawPicture).toHaveBeenCalledTimes(2);
  film.stop();
});

test('the film lets the page answer before each moment it gets ready, so Skip ends the work and frees it', async () => {
  // The view goes once the second moment is drawn.
  const letPageAnswer = () =>
    drawPicture.mock.calls.length < 2 ? Promise.resolve() : Promise.reject(new Error('gone'));

  await expect(
    startFilm(document.createElement('div'), NO_WORDS, false, letPageAnswer),
  ).rejects.toThrow('gone');

  expect(drawPicture).toHaveBeenCalledTimes(2);
  expect(giveUpContext).toHaveBeenCalledOnce();
});
