// @vitest-environment happy-dom
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import type { ProjectAsset, ProjectBlock } from '@rbs/plugin-api';
import { makeToyProject } from './editor-test-base';
import { mountEditor } from './editor-mount';

afterEach(cleanup);

const PICTURE: ProjectAsset = {
  id: 'a1',
  name: 'cat.png',
  type: 'image/png',
  size: 4,
  hash: 'cafe',
  file: 'assets/a1.png',
};
const SOUND: ProjectAsset = {
  id: 'a2',
  name: 'a-very-long-ocean-waves-name.wav',
  type: 'audio/wav',
  size: 4,
  hash: 'beef',
  file: 'assets/a2.wav',
};

// One block on its own, in a project that holds both files.
function mountBlock(block: ProjectBlock) {
  const project = makeToyProject({ b1: block }, [{ top: 'b1', x: 0, y: 0 }]);
  return mountEditor({ ...project, assets: [PICTURE, SOUND] });
}

test.each([
  ['toy.picture', 'Choose a picture'],
  ['toy.play-file', 'Choose a sound'],
  ['toy.load', 'Choose a file'],
])('the empty file slot of %s says "%s"', async (name, words) => {
  await mountBlock({ name });

  expect(screen.getByRole('button', { name: `file: ${words}` }).textContent).toBe(words);
});

test("a picture slot shows a thumbnail of the chosen picture, and says the picture's name", async () => {
  await mountBlock({ name: 'toy.picture', slots: { file: { asset: 'a1' } } });

  const slot = screen.getByRole('button', { name: 'file: cat.png' });
  // The thumbnail is a picture only, hidden from screen readers: the slot's name says the file.
  const thumbnail = await within(slot).findByRole('presentation', { hidden: true });
  expect(thumbnail.getAttribute('src')).toMatch(/^blob:/);
});

test("a sound slot shows the sound's name, cut short", async () => {
  await mountBlock({ name: 'toy.play-file', slots: { file: { asset: 'a2' } } });

  const slot = screen.getByRole('button', { name: 'file: a-very-long-ocean-waves-name.wav' });
  expect(slot.textContent).toBe('a-very-long-ocean-wa…');
});
