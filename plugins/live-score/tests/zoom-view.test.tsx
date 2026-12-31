// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { DEFAULT_SCALE } from '../zoom';
import { fakeProgram } from './fake-program';
import { notePlayed } from './note-played';
import { chooseEditMode, showLiveScore } from './show-live-score';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const NOTE = notePlayed();

// The zoom shown, as a level: 1 is 100%, drawn at the default scale.
function shownZoom(): number {
  const content = document.querySelector<HTMLElement>('.live-score-content');
  return Number(content?.style.zoom) / DEFAULT_SCALE;
}

function scroller(): Element {
  return document.querySelector('.live-score-scroll') ?? document.body;
}

// A press of + or − glides over a few screen frames.
async function pressAndGlide(name: string | RegExp) {
  fireEvent.click(screen.getByRole('button', { name }));
  await act(async () => {
    await Promise.resolve();
    vi.advanceTimersByTime(500);
  });
}

test('Zoom in draws the score bigger and shows its percentage, which puts it back to 100%', async () => {
  const liveScore = await showLiveScore();
  await liveScore.send(NOTE);
  await pressAndGlide('Zoom in');
  expect(shownZoom()).toBeCloseTo(1.25);
  expect(screen.getByRole('button', { name: /back to normal size/ }).textContent).toBe('125%');

  await pressAndGlide(/back to normal size/);
  expect(shownZoom()).toBeCloseTo(1);
});

test('Zoom out stops at the smallest zoom, where its button turns off', async () => {
  const liveScore = await showLiveScore();
  await liveScore.send(NOTE);

  for (let press = 0; press < 5; press += 1) await pressAndGlide('Zoom out');

  expect(shownZoom()).toBeCloseTo(0.5);
  expect(screen.getByRole('button', { name: 'Zoom out' })).toHaveProperty('disabled', true);
});

// The test page's wheel events have no keys or pointer place, so they are added here.
function turnWheel(isCtrlHeld: boolean) {
  const wheel = new WheelEvent('wheel', { deltaY: -100, bubbles: true, cancelable: true });
  Object.defineProperties(wheel, {
    ctrlKey: { value: isCtrlHeld },
    metaKey: { value: false },
    clientX: { value: 0 },
    clientY: { value: 0 },
  });
  scroller().dispatchEvent(wheel);
}

test('Ctrl with the wheel zooms the score; the wheel alone only scrolls', async () => {
  const liveScore = await showLiveScore();
  await liveScore.send(NOTE);

  turnWheel(false);
  await liveScore.send();
  expect(shownZoom()).toBe(1);
  turnWheel(true);
  await liveScore.send();

  expect(shownZoom()).toBeGreaterThan(1);
});

test('a drag on the drawn score moves a pitch by the steps it covers on the drawn staff', async () => {
  const sol = { name: 'music.pitch', slots: { pitch: { name: 'sol', octave: 4 } } };
  const { program, applied } = fakeProgram({ p1: sol });
  const liveScore = await showLiveScore((base) => {
    base.program = program;
  });
  chooseEditMode();
  await liveScore.send(NOTE);
  const head = document.querySelector('[data-block="p1"]') ?? document.body;

  // At 100% the score is drawn 1.25 times its size, so 10 pixels on screen are 8 of its own: two steps.
  fireEvent.pointerDown(head, { clientX: 10, clientY: 100 });
  fireEvent.pointerMove(head, { clientX: 10, clientY: 90 });
  fireEvent.pointerUp(head);

  expect(applied[0]?.changes[0]).toMatchObject({ after: { name: 'ti', octave: 4 } });
});

test('two fingers moving apart zoom the score in', async () => {
  const liveScore = await showLiveScore();
  await liveScore.send(NOTE);
  const touch = { pointerType: 'touch' };

  fireEvent.pointerDown(scroller(), { ...touch, pointerId: 1, clientX: 100, clientY: 50 });
  fireEvent.pointerDown(scroller(), { ...touch, pointerId: 2, clientX: 140, clientY: 50 });
  fireEvent.pointerMove(scroller(), { ...touch, pointerId: 2, clientX: 180, clientY: 50 });
  await liveScore.send();

  expect(shownZoom()).toBeCloseTo(2);
});

test('a finger whose lift was never heard makes no pinch with the next one, but two real fingers do', async () => {
  const liveScore = await showLiveScore();
  await liveScore.send(NOTE);
  const first = { pointerType: 'touch', isPrimary: true, clientY: 50 };
  const second = { ...first, isPrimary: false };
  fireEvent.pointerDown(scroller(), { ...first, pointerId: 5, clientX: 300 });

  fireEvent.pointerDown(scroller(), { ...first, pointerId: 7, clientX: 100 });
  fireEvent.pointerMove(scroller(), { ...first, pointerId: 7, clientX: 200 });
  await liveScore.send();
  expect(shownZoom()).toBe(1);

  fireEvent.pointerDown(scroller(), { ...second, pointerId: 8, clientX: 240 });
  fireEvent.pointerMove(scroller(), { ...second, pointerId: 8, clientX: 280 });
  await liveScore.send();
  expect(shownZoom()).toBeCloseTo(2);
});
