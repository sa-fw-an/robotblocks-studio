// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { listSlides } from '../slides';
import english from '../text/en.json' with { type: 'json' };
import { WELCOME_SLIDES } from '../welcome-slides';
import { addTarget, answerWelcome, showTourButton, slidesWindow, startButton } from './show-tour';

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
});

const MOST_WELCOME_SLIDES = 6;
const RUN_BOX = { x: 400, y: 10, width: 200, height: 50 };
const HIDDEN_BOX = { x: 0, y: 0, width: 0, height: 0 };

async function openWelcome(): Promise<void> {
  await answerWelcome(await showTourButton());
}

function ring(): HTMLElement | null {
  return document.querySelector<HTMLElement>('[aria-hidden="true"][style*="pointer-events"]');
}

test('the welcome is short, and its last slide finishes it', async () => {
  await openWelcome();
  expect(WELCOME_SLIDES.length).toBeLessThanOrEqual(MOST_WELCOME_SLIDES);

  for (let slide = 1; slide < WELCOME_SLIDES.length; slide++) {
    fireEvent.keyDown(slidesWindow(), { key: 'ArrowRight' });
  }
  expect(slidesWindow().textContent).toContain(english.welcome.keep);
  fireEvent.click(screen.getByRole('button', { name: english.finish }));

  expect(screen.queryByRole('dialog')).toBeNull();
});

test('the Play slide puts a ring around the run buttons', async () => {
  addTarget('run.controls', RUN_BOX);
  await openWelcome();
  expect(ring()).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: english.nextSlide }));

  expect(slidesWindow().textContent).toContain(english.steps.play);
  expect(ring()?.style).toMatchObject({ left: '396px', width: '208px' });
});

test('a part that is not drawn, like the palettes on a phone, gets no ring', async () => {
  addTarget('palette.bar', HIDDEN_BOX);
  await openWelcome();

  for (let press = 0; press < 3; press++) {
    fireEvent.keyDown(slidesWindow(), { key: 'ArrowRight' });
  }

  expect(slidesWindow().textContent).toContain(english.welcome.findBlocks);
  expect(ring()).toBeNull();
});

test('the tour button opens all the slides in place of the welcome', async () => {
  await openWelcome();

  fireEvent.click(startButton());

  expect(slidesWindow().textContent).toContain(`1/${listSlides([]).length}`);
});
