// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { listSlides } from '../slides';
import { WELCOME_SLIDES } from '../welcome-slides';
import english from '../text/en.json' with { type: 'json' };
import { answerWelcome, closeHome, showTourButton, slidesWindow, startButton } from './show-tour';

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
});

test('the first visit opens the short welcome once the welcome is answered', async () => {
  const kernel = await showTourButton();
  expect(screen.queryByRole('dialog')).toBeNull();

  await answerWelcome(kernel);

  expect(slidesWindow().textContent).toContain(`1/${WELCOME_SLIDES.length}`);
  expect(slidesWindow().textContent).toContain(english.welcome.snap);
  expect(document.activeElement).toBe(slidesWindow());
});

test('a later visit opens nothing when Home closes', async () => {
  const kernel = await showTourButton();

  await closeHome(kernel);

  expect(screen.queryByRole('dialog')).toBeNull();
});

test('after the first visit, the compass button opens all the slides', async () => {
  const kernel = await showTourButton();
  await answerWelcome(kernel);
  fireEvent.keyDown(slidesWindow(), { key: 'Escape' });
  await closeHome(kernel);
  expect(screen.queryByRole('dialog')).toBeNull();

  fireEvent.click(startButton());

  expect(slidesWindow().textContent).toContain(`1/${listSlides(false).length}`);
});
