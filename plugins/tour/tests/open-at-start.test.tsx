// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import english from '../text/en.json' with { type: 'json' };
import { showTourButton, slidesWindow } from './show-tour';

// Each test file gets its own page, as the tour opens by itself once per page (open-at-start.ts).
afterEach(() => {
  cleanup();
  document.body.replaceChildren();
});

test('a later visit opens the slides at start until the tour is finished, once per page', async () => {
  const userValues = { 'tour.openAtStart': true };
  await showTourButton(userValues);
  expect(slidesWindow().textContent).toContain(english.slides.welcome.title);
  cleanup();

  await showTourButton(userValues);

  expect(screen.queryByRole('dialog')).toBeNull();
});
