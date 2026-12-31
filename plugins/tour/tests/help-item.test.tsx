// @vitest-environment happy-dom
import { act, cleanup } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import contents from '../main';
import info from '../plugin';
import { showTourButton, slidesWindow } from './show-tour';

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
});

test('picking Take a tour in the Help menu opens the tour slides', async () => {
  const kernel = await showTourButton();
  const piece = contents.pieces?.find((placed) => placed.name === 'start');

  expect(piece?.space).toBe('help.menu');
  act(() => {
    piece?.act?.(kernel.apiFor(info.name));
  });

  expect(slidesWindow()).toBeDefined();
});
