// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import type { PlainValue } from '@rbs/plugin-api';
import { afterEach, expect, test } from 'vitest';
import info from '../plugin';
import { SLIDES } from '../slides';
import english from '../text/en.json' with { type: 'json' };
import { showTourButton, slidesWindow, startButton } from './show-tour';

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
  document.documentElement.dir = '';
});

const LAST = SLIDES.length;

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

test('the last slide says Finish, which closes the tour and stops it opening at start', async () => {
  const userValues: Record<string, PlainValue> = { 'tour.openAtStart': true };
  await showTourButton(userValues);
  fireEvent.click(startButton());
  for (let slide = 1; slide < LAST; slide++) press('ArrowRight');
  expect(liveWords()).toContain(english.slides.done.title);

  fireEvent.click(screen.getByRole('button', { name: english.finish }));

  expect(screen.queryByRole('dialog')).toBeNull();
  expect(userValues['tour.openAtStart']).toBe(false);
});

test('"Don\'t show again" is remembered as a user setting, and shows ticked next time', async () => {
  const userValues: Record<string, PlainValue> = { 'tour.openAtStart': true };
  await showTourButton(userValues);
  fireEvent.click(startButton());

  fireEvent.click(screen.getByRole('checkbox', { name: english.dontShowAgain }));
  press('Escape');
  fireEvent.click(startButton());

  expect(userValues['tour.openAtStart']).toBe(false);
  expect(screen.getByRole('checkbox', { name: english.dontShowAgain })).toHaveProperty(
    'checked',
    true,
  );
});

test('"Take a tour" in Settings opens the slides again', async () => {
  const kernel = await showTourButton();
  const action = kernel.registry.settingsActions.get('tour.start');

  act(() => {
    action?.act(kernel.apiFor(info.name));
  });

  expect(action?.label).toBe('tour.start');
  expect(slidesWindow().textContent).toContain(english.slides.welcome.title);
});

test('"Take a tour" in Settings shows the compass, like the toolbar button', async () => {
  const kernel = await showTourButton();

  expect(kernel.registry.settingsActions.get('tour.start')?.icon).toBe('compass');
});

test('every slide has a title and words in English', () => {
  const slideWords: Record<string, { title: string; text: string } | undefined> = english.slides;
  for (const slide of SLIDES) {
    expect(slideWords[slide.name]?.title, slide.name).toBeTruthy();
    expect(slideWords[slide.name]?.text, slide.name).toBeTruthy();
  }
});
