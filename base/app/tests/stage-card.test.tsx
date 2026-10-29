// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, onTestFinished, test } from 'vitest';
import type { PieceDefinition, PlainValue } from '@rbs/plugin-api';
import { makeFindText } from '../src/index';
import { BASE_ENGLISH, makeLanguageFiles } from '../src/window/language-files';
import { makePseudoLanguage } from '../src/window/pseudo-languages';
import { SEA_WITH_PIECES, SEA_WORDS, showWindow } from './window-setup';

afterEach(cleanup);

const WIDE_STAGE: PieceDefinition = {
  name: 'map',
  space: 'stage',
  order: 10,
  label: 'sea.map',
  view: () => 'wide map',
  aspectRatio: 2,
};

function stageCard(): HTMLElement {
  return screen.getByRole('region', { name: 'Stage' });
}

function lastWritten(written: [string, PlainValue][], name: string): PlainValue | undefined {
  return written.findLast(([writtenName]) => writtenName === name)?.[1];
}

// happy-dom lays nothing out, so the workspace and the card are given sizes by hand.
function giveSizes(card: HTMLElement): void {
  const workspace = screen.getByRole('main', { name: 'Workspace' });
  Object.defineProperty(workspace, 'clientWidth', { value: 1000 });
  Object.defineProperty(workspace, 'clientHeight', { value: 600 });
  Object.defineProperty(card, 'offsetWidth', { value: 300 });
  Object.defineProperty(card, 'offsetHeight', { value: 200 });
}

test("the stage card's title shows the stage icon before its name", async () => {
  await showWindow();

  const title = within(stageCard()).getByRole('heading', { name: 'Stage' });

  expect(title.querySelector('svg.rbs-icon-stage')?.getAttribute('aria-hidden')).toBe('true');
});

test('the hidden card folds into a Stage button that keeps the stage icon', async () => {
  await showWindow();

  fireEvent.click(screen.getByRole('button', { name: 'Hide the stage' }));

  const showButton = within(stageCard()).getByRole('button', { name: 'Stage' });
  expect(showButton.querySelector('svg.rbs-icon-stage')).not.toBeNull();
});

test('the hide button folds the card into a Stage button that has focus', async () => {
  await showWindow();

  fireEvent.click(screen.getByRole('button', { name: 'Hide the stage' }));

  const showButton = within(stageCard()).getByRole('button', { name: 'Stage' });
  expect(document.activeElement).toBe(showButton);
  expect(within(stageCard()).queryByRole('button', { name: 'Full screen' })).toBeNull();
});

test('the piece stays on the page while the card is hidden, so its drawing is kept', async () => {
  await showWindow();

  fireEvent.click(screen.getByRole('button', { name: 'Hide the stage' }));

  expect(stageCard().textContent).toContain('waves');
});

test('the Stage button brings the card back, with focus on the hide button', async () => {
  await showWindow({ stored: { 'app.stageCard.desktop': { mode: 'hidden' } } });

  fireEvent.click(within(stageCard()).getByRole('button', { name: 'Stage' }));

  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Hide the stage' }));
});

test('full screen is left with Escape, which does not stop the program', async () => {
  const shown = await showWindow();
  fireEvent.click(screen.getByRole('button', { name: 'Full screen' }));
  const leaveButton = screen.getByRole('button', { name: 'Leave full screen' });
  expect(document.activeElement).toBe(leaveButton);

  fireEvent.keyDown(leaveButton, { key: 'Escape' });

  expect(stageCard().dataset.mode).toBe('card');
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Full screen' }));
  expect(shown.calls).not.toContainEqual(['stop']);
});

test('Escape stops the program again once full screen is left', async () => {
  const shown = await showWindow();
  fireEvent.click(screen.getByRole('button', { name: 'Full screen' }));
  fireEvent.keyDown(screen.getByRole('button', { name: 'Leave full screen' }), { key: 'Escape' });

  fireEvent.keyDown(screen.getByRole('button', { name: 'Full screen' }), { key: 'Escape' });

  expect(shown.calls).toContainEqual(['stop']);
});

test('the mode is remembered for this layout size, not in the project', async () => {
  const shown = await showWindow();

  fireEvent.click(screen.getByRole('button', { name: 'Full screen' }));

  expect(lastWritten(shown.written, 'app.stageCard.desktop')).toEqual({ mode: 'full' });
  expect(shown.program.read().settings).toEqual({});
});

test('a remembered mode comes back when the window opens', async () => {
  await showWindow({ stored: { 'app.stageCard.desktop': { mode: 'full' } } });

  expect(stageCard().dataset.mode).toBe('full');
});

test('the stage keeps the aspect ratio its piece gives', async () => {
  await showWindow({ contents: { ...SEA_WITH_PIECES, pieces: [WIDE_STAGE] } });

  expect(stageCard().style.getPropertyValue('--rbs-stage-ratio')).toBe('2');
});

test('arrow keys on the title move the card, and Shift with arrow keys resizes it', async () => {
  const place = { x: 100, y: 50, width: 300 };
  const shown = await showWindow({ stored: { 'app.stageCard.desktop': { mode: 'card', place } } });
  giveSizes(stageCard());
  const title = within(stageCard()).getByRole('heading', { name: 'Stage' });

  fireEvent.keyDown(title, { key: 'ArrowRight' });
  fireEvent.keyDown(title, { key: 'ArrowDown', shiftKey: true });

  expect(lastWritten(shown.written, 'app.stageCard.desktop')).toEqual({
    mode: 'card',
    place: { x: 116, y: 50, width: 316 },
  });
  expect(stageCard().style.left).toBe('116px');
});

test('"stays inside the workspace": a key move past the edge stops at it', async () => {
  const place = { x: 690, y: 0, width: 300 };
  const shown = await showWindow({ stored: { 'app.stageCard.desktop': { mode: 'card', place } } });
  giveSizes(stageCard());

  fireEvent.keyDown(within(stageCard()).getByRole('heading', { name: 'Stage' }), {
    key: 'ArrowRight',
  });

  expect(lastWritten(shown.written, 'app.stageCard.desktop')).toEqual({
    mode: 'card',
    place: { x: 700, y: 0, width: 300 },
  });
});

test('dragging the header moves the card and remembers where it was dropped', async () => {
  const place = { x: 100, y: 50, width: 300 };
  const shown = await showWindow({ stored: { 'app.stageCard.desktop': { mode: 'card', place } } });
  giveSizes(stageCard());
  const header = within(stageCard()).getByRole('heading', { name: 'Stage' });

  fireEvent.pointerDown(header, { button: 0, pointerId: 1, clientX: 0, clientY: 0 });
  fireEvent.pointerMove(header, { pointerId: 1, clientX: 40, clientY: 30 });
  fireEvent(header, new Event('lostpointercapture', { bubbles: true }));

  expect(lastWritten(shown.written, 'app.stageCard.desktop')).toEqual({
    mode: 'card',
    place: { x: 140, y: 80, width: 300 },
  });
});

test('right to left, the resize corner is on the left, so dragging it left makes the card wider', async () => {
  onTestFinished(() => {
    document.documentElement.dir = '';
  });
  const english = makeLanguageFiles(BASE_ENGLISH, { sea: SEA_WORDS });
  const rightToLeft = makeFindText(makePseudoLanguage('en-x-rtl', english), english);
  const place = { x: 400, y: 50, width: 300 };
  const stored = { 'app.stageCard.desktop': { mode: 'card', place } };
  const shown = await showWindow({ stored, findText: rightToLeft });
  giveSizes(stageCard());
  const corner = stageCard().querySelector('.rbs-stage-resize');
  if (corner === null) throw new Error('The card has no resize corner');

  fireEvent.pointerDown(corner, { button: 0, pointerId: 1, clientX: 400, clientY: 0 });
  fireEvent.pointerMove(corner, { pointerId: 1, clientX: 360, clientY: 0 });
  fireEvent(corner, new Event('lostpointercapture', { bubbles: true }));

  expect(lastWritten(shown.written, 'app.stageCard.desktop')).toEqual({
    mode: 'card',
    place: { x: 360, y: 50, width: 340 },
  });
});
