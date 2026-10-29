// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import type { PlainValue } from '@rbs/plugin-api';
import { afterEach, expect, test } from 'vitest';
import { answerWelcome, showTourButton, slidesWindow } from './show-tour';

// Each test file gets its own page, as the tour opens by itself once per page (open-at-start.ts).
afterEach(() => {
  cleanup();
  document.body.replaceChildren();
});

test('the welcome tour opens once after the welcome, and not again when the plugins restart', async () => {
  const userValues: Record<string, PlainValue> = {};
  const kernel = await showTourButton(userValues);

  await answerWelcome(kernel);
  expect(slidesWindow()).toBeTruthy();
  expect(userValues['tour.openAtStart']).toBe(true);
  fireEvent.keyDown(slidesWindow(), { key: 'Escape' });
  cleanup();
  await showTourButton(userValues);

  expect(screen.queryByRole('dialog')).toBeNull();
});
