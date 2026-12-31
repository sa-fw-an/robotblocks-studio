// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { SLIDES } from '../slides';
import english from '../text/en.json' with { type: 'json' };
import {
  addTarget,
  pointerCard,
  SHOWN_BOX,
  showTourButton,
  slidesWindow,
  startButton,
} from './show-tour';

// happy-dom's page is 1024 × 768, so this box is past its end.
const OFF_SCREEN_BOX = { x: 2000, y: 10, width: 200, height: 100 };

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
});

// The pointer tour starts from the first slide's "Show me around".
function startPointerTour(): void {
  fireEvent.click(startButton());
  fireEvent.click(screen.getByRole('button', { name: english.showAround }));
}

// Reads each step's words, pressing Next until the last step, which says Done.
function readAllSteps(): string[] {
  const words = [pointerCard()?.textContent];
  while (screen.queryByRole('button', { name: english.next }) !== null) {
    fireEvent.click(screen.getByRole('button', { name: english.next }));
    words.push(pointerCard()?.textContent);
  }
  return words.map((step) => step ?? '');
}

test('the tour skips parts that are missing, hidden or off screen', async () => {
  addTarget('palette.bar', SHOWN_BOX);
  addTarget('workspace', SHOWN_BOX);
  addTarget('run.controls', SHOWN_BOX, true);
  addTarget('stage', OFF_SCREEN_BOX);
  await showTourButton();

  startPointerTour();
  const steps = readAllSteps();

  expect(steps).toEqual([
    expect.stringContaining(`Step 1 of 2${english.steps.palettes}`),
    expect.stringContaining(`Step 2 of 2${english.steps.workspace}`),
  ]);
});

test("the pointer card's buttons are the window's touch size", async () => {
  // happy-dom loads no style sheets by itself.
  const styles = document.createElement('style');
  styles.textContent = `:root { --rbs-touch: 44px; } ${readFileSync(join(import.meta.dirname, '../tour-slides.css'), 'utf8')}`;
  document.body.append(styles);
  addTarget('palette.bar', SHOWN_BOX);
  await showTourButton();

  startPointerTour();

  expect(getComputedStyle(screen.getByRole('button', { name: english.done })).minHeight).toBe(
    '44px',
  );
});

test('the pointer card takes focus, and Escape goes back to the slide it started from', async () => {
  addTarget('workspace', SHOWN_BOX);
  await showTourButton();
  startPointerTour();
  const card = pointerCard();
  expect(document.activeElement).toBe(card);

  if (card !== null) fireEvent.keyDown(card, { key: 'Escape' });

  expect(pointerCard()).toBeNull();
  expect(document.activeElement).toBe(slidesWindow());
  expect(slidesWindow().textContent).toContain(english.slides.welcome.title);
});

test('Skip ends the pointer tour before its last step', async () => {
  addTarget('palette.bar', SHOWN_BOX);
  addTarget('workspace', SHOWN_BOX);
  await showTourButton();
  startPointerTour();

  fireEvent.click(screen.getByRole('button', { name: english.skip }));

  expect(pointerCard()).toBeNull();
});

test('Back goes to the step before', async () => {
  addTarget('palette.bar', SHOWN_BOX);
  addTarget('workspace', SHOWN_BOX);
  await showTourButton();
  startPointerTour();
  fireEvent.click(screen.getByRole('button', { name: english.next }));

  fireEvent.click(screen.getByRole('button', { name: english.back }));

  expect(pointerCard()?.textContent).toContain(english.steps.palettes);
});

test('the first step has no Back, so every button there does something', async () => {
  addTarget('palette.bar', SHOWN_BOX);
  addTarget('workspace', SHOWN_BOX);
  await showTourButton();

  startPointerTour();

  expect(screen.queryByRole('button', { name: english.back })).toBeNull();
});

test('with nothing to point at, the first slide offers no "Show me around"', async () => {
  addTarget('workspace', SHOWN_BOX, true);
  await showTourButton();

  fireEvent.click(startButton());

  expect(screen.queryByRole('button', { name: english.showAround })).toBeNull();
});

test('a slide\'s "Show me" points at its one part, with no step count', async () => {
  addTarget('run.controls', SHOWN_BOX);
  await showTourButton();
  fireEvent.click(startButton());
  const playSlide = SLIDES.findIndex((slide) => slide.name === 'play');
  for (let slide = 0; slide < playSlide; slide++) {
    fireEvent.click(screen.getByRole('button', { name: english.nextSlide }));
  }

  fireEvent.click(screen.getByRole('button', { name: english.showMe }));

  expect(pointerCard()?.textContent).toBe(
    `${english.title}${english.slides.play.text}${english.done}`,
  );
});
