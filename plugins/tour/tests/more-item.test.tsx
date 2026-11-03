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

test('the toolbar piece’s act opens the tour slides, as its button does, so it works from More', async () => {
  const kernel = await showTourButton();
  const piece = contents.pieces?.find((placed) => placed.name === 'start');

  act(() => {
    piece?.act?.(kernel.apiFor(info.name));
  });

  expect(slidesWindow()).toBeDefined();
});
