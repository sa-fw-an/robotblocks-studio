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

function iconIn(slot: HTMLElement): string | undefined {
  return slot.querySelector('.rbs-icon')?.getAttribute('class')?.replace('rbs-icon ', '');
}

test('an empty picture slot shows the picture icon and "Choose a picture", and says so', async () => {
  await mountBlock({ name: 'toy.picture' });

  const slot = screen.getByRole('button', { name: 'file: Choose a picture' });
  expect(iconIn(slot)).toBe('rbs-icon-image');
  expect(slot.textContent).toBe('Choose a picture');
});

test('an empty sound slot shows the speaker icon and "Choose a sound"', async () => {
  await mountBlock({ name: 'toy.play-file' });

  const slot = screen.getByRole('button', { name: 'file: Choose a sound' });
  expect(iconIn(slot)).toBe('rbs-icon-speaker');
  expect(slot.textContent).toBe('Choose a sound');
});

test('an empty file slot of any kind shows the file icon and "Choose a file"', async () => {
  await mountBlock({ name: 'toy.load' });

  const slot = screen.getByRole('button', { name: 'file: Choose a file' });
  expect(iconIn(slot)).toBe('rbs-icon-file');
});

test("a picture slot shows a thumbnail of the chosen picture, and says the picture's name", async () => {
  await mountBlock({ name: 'toy.picture', slots: { file: { asset: 'a1' } } });

  const slot = screen.getByRole('button', { name: 'file: cat.png' });
  // The thumbnail is a picture only, hidden from screen readers: the slot's name says the file.
  const thumbnail = await within(slot).findByRole('presentation', { hidden: true });
  expect(thumbnail.getAttribute('src')).toMatch(/^blob:/);
});

test("a sound slot shows the speaker icon and the sound's name, cut short", async () => {
  await mountBlock({ name: 'toy.play-file', slots: { file: { asset: 'a2' } } });

  const slot = screen.getByRole('button', { name: 'file: a-very-long-ocean-waves-name.wav' });
  expect(iconIn(slot)).toBe('rbs-icon-speaker');
  expect(slot.textContent).toBe('a-very-long-ocean-wa…');
});
