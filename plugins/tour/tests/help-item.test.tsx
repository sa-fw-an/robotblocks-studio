// @vitest-environment happy-dom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import contents from '../main';
import info from '../plugin';
import { TourView } from '../tour-view';
import { showTourButton, slidesWindow } from './show-tour';

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
});

test('picking Take a tour in the Help menu opens the tour slides', async () => {
  const kernel = await showTourButton();
  const piece = contents.pieces?.find((placed) => placed.name === 'start');

  act(() => {
    piece?.act?.(kernel.apiFor(info.name));
  });

  expect(slidesWindow()).toBeDefined();
});

test('the Help menu item has its label and compass icon, and its view draws no button of its own', async () => {
  const kernel = await showTourButton();
  cleanup();
  const piece = contents.pieces?.find((placed) => placed.name === 'start');

  render(<TourView api={kernel.apiFor(info.name)} />);

  expect(piece?.space).toBe('help.menu');
  expect(piece?.label).toBe('tour.start');
  expect(piece?.icon).toBe('compass');
  expect(screen.queryByRole('button')).toBeNull();
});
