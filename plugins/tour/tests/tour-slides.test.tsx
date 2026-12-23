// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import type { ServerConnection } from '@rbs/plugin-api';
import { listSlides, SLIDES } from '../slides';
import english from '../text/en.json' with { type: 'json' };
import { addTarget, showTourButton, slidesWindow, startButton } from './show-tour';

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
  document.documentElement.dir = '';
});

// The stand-in base has no server.
const LAST = listSlides([]).length;

function liveWords(): string {
  return slidesWindow().querySelector('[aria-live="polite"]')?.textContent ?? '';
}

function press(key: string): void {
  fireEvent.keyDown(slidesWindow(), { key });
}

test('the tour button opens the first slide, with its count, and the window takes focus', async () => {
  await showTourButton();

  fireEvent.click(startButton());

  expect(document.activeElement).toBe(slidesWindow());
  expect(slidesWindow().textContent).toContain(`1/${LAST}`);
  expect(liveWords()).toBe(
    `Slide 1 of ${LAST}${english.slides.welcome.title}${english.slides.welcome.text}`,
  );
});

test('Next and Previous move one slide, and Previous is off on the first slide', async () => {
  await showTourButton();
  fireEvent.click(startButton());
  const previous = screen.getByRole('button', { name: english.previousSlide });
  expect(previous).toHaveProperty('disabled', true);

  fireEvent.click(screen.getByRole('button', { name: english.nextSlide }));
  fireEvent.click(screen.getByRole('button', { name: english.nextSlide }));
  fireEvent.click(previous);

  expect(liveWords()).toContain(english.slides.turtle.title);
  expect(slidesWindow().textContent).toContain(`2/${LAST}`);
});

test('the right arrow key goes forward and the left one back', async () => {
  await showTourButton();
  fireEvent.click(startButton());

  press('ArrowRight');
  press('ArrowRight');
  press('ArrowLeft');

  expect(liveWords()).toContain(english.slides.turtle.title);
});

test('right to left, the left arrow key goes forward', async () => {
  document.documentElement.dir = 'rtl';
  await showTourButton();
  fireEvent.click(startButton());

  press('ArrowLeft');

  expect(liveWords()).toContain(english.slides.turtle.title);
});

test('Escape closes the slides and gives focus back to the tour button', async () => {
  await showTourButton();
  // A browser focuses a button as it is pressed; happy-dom doesn't, so the test does.
  startButton().focus();
  fireEvent.click(startButton());

  press('Escape');

  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.activeElement).toBe(startButton());
});

test('the last slide says Finish, which closes the tour', async () => {
  await showTourButton();
  fireEvent.click(startButton());
  for (let slide = 1; slide < LAST; slide++) press('ArrowRight');
  expect(liveWords()).toContain(english.slides.done.title);

  fireEvent.click(screen.getByRole('button', { name: english.finish }));

  expect(screen.queryByRole('dialog')).toBeNull();
});

test('every slide has a title and words in English', () => {
  const slideWords: Record<string, { title: string; text: string } | undefined> = english.slides;
  for (const slide of SLIDES) {
    expect(slideWords[slide.name]?.title, slide.name).toBeTruthy();
    expect(slideWords[slide.name]?.text, slide.name).toBeTruthy();
  }
});

test('a slide about a server feature shows only while the server offers it', () => {
  const names = (offered: string[]) => listSlides(offered).map((slide) => slide.name);

  expect(names(['ai', 'planet', 'rooms'])).toEqual(
    expect.arrayContaining(['ask', 'planet', 'lessons']),
  );
  expect(names([])).toContain('lessons');
  expect(names([])).not.toContain('ask');
  expect(names(['ai'])).toContain('ask');
  expect(names(['ai'])).not.toContain('planet');
});

test('with a server that offers everything, the open tour counts the slides about it too', async () => {
  await showTourButton({
    connection: () => ({ kind: 'connected', features: ['ai', 'planet', 'rooms'] }),
  });

  fireEvent.click(startButton());

  expect(slidesWindow().textContent).toContain(`1/${SLIDES.length}`);
});

test('the slides stay the same after "Show me", even if the server connected meanwhile', async () => {
  let connection: ServerConnection = { kind: 'off' };
  addTarget('palette.bar', { x: 10, y: 10, width: 40, height: 40 });
  await showTourButton({ connection: () => connection });
  fireEvent.click(startButton());
  fireEvent.click(screen.getByRole('button', { name: english.showAround }));

  connection = { kind: 'connected', features: ['ai', 'planet', 'rooms'] };
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

  expect(slidesWindow().textContent).toContain(`1/${LAST}`);
});
