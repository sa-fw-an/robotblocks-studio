// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { createPortal } from 'react-dom';
import { afterEach, expect, onTestFinished, test } from 'vitest';
import type { PieceButtonState, PieceDefinition, PlainValue } from '@rbs/plugin-api';
import { makeFindText } from '../src/index';
import { BASE_ENGLISH, makeLanguageFiles } from '../src/window/language-files';
import { makePseudoLanguage } from '../src/window/pseudo-languages';
import { showWindow } from './window-setup';
import { SEA_WITH_PIECES, SEA_WORDS } from './sea-pieces';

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

test('the header shows the stage icon before its name, like a tool window', async () => {
  await showWindow();

  const header = stageCard().querySelector('.rbs-card-header');

  expect(header?.firstElementChild?.classList.contains('rbs-icon-stage')).toBe(true);
});

test('minimize puts the stage in the tray, with focus on its chip', async () => {
  await showWindow();
  screen.getByRole('button', { name: 'Minimize the stage' }).focus();

  fireEvent.click(screen.getByRole('button', { name: 'Minimize the stage' }));

  expect(stageCard().dataset.mode).toBe('minimized');
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Bring back Stage' }));
});

test('the piece stays on the page while the stage is minimized, so its drawing is kept', async () => {
  await showWindow();

  fireEvent.click(screen.getByRole('button', { name: 'Minimize the stage' }));

  expect(stageCard().textContent).toContain('waves');
});

test('a stage hidden by an older version opens minimized', async () => {
  await showWindow({ stored: { 'app.stageCard.desktop': { mode: 'hidden' } } });

  expect(stageCard().dataset.mode).toBe('minimized');
});

test('full screen is left with Escape, which does not stop the program', async () => {
  const shown = await showWindow();
  fireEvent.click(screen.getByRole('button', { name: 'Maximize the stage' }));
  const backButton = screen.getByRole('button', { name: 'Back to window' });
  expect(document.activeElement).toBe(backButton);

  fireEvent.keyDown(backButton, { key: 'Escape' });

  expect(stageCard().dataset.mode).toBe('card');
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Maximize the stage' }));
  expect(shown.calls).not.toContainEqual(['stop']);
});

test('Shift+Space leaves the focus in the blocks, also after the stage buttons were used', async () => {
  await showWindow();
  fireEvent.click(screen.getByRole('button', { name: 'Maximize the stage' }));
  fireEvent.click(screen.getByRole('button', { name: 'Back to window' }));
  const workspace = screen.getByRole('main', { name: 'Workspace' });
  workspace.focus();

  fireEvent.keyDown(workspace, { key: ' ', shiftKey: true });
  fireEvent.keyDown(workspace, { key: ' ', shiftKey: true });

  expect(stageCard().dataset.mode).toBe('card');
  expect(document.activeElement).toBe(workspace);
});

test('Escape stops the program again once full screen is left', async () => {
  const shown = await showWindow();
  fireEvent.click(screen.getByRole('button', { name: 'Maximize the stage' }));
  fireEvent.keyDown(screen.getByRole('button', { name: 'Back to window' }), { key: 'Escape' });

  fireEvent.keyDown(screen.getByRole('button', { name: 'Maximize the stage' }), { key: 'Escape' });

  expect(shown.calls).toContainEqual(['stop']);
});

test('Escape leaves full screen even when focus is outside the stage, and does not stop the program', async () => {
  const shown = await showWindow({ stored: { 'app.stageCard.desktop': { mode: 'full' } } });

  fireEvent.keyDown(document.body, { key: 'Escape' });

  expect(stageCard().dataset.mode).toBe('card');
  expect(shown.calls).not.toContainEqual(['stop']);
});

test('the mode is remembered for this layout size, not in the project', async () => {
  const shown = await showWindow();

  fireEvent.click(screen.getByRole('button', { name: 'Maximize the stage' }));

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

test('full screen shows one labelled button back, and no Play of its own', async () => {
  await showWindow({ stored: { 'app.stageCard.desktop': { mode: 'full' } } });

  expect(within(stageCard()).getByRole('button', { name: 'Back to window' }).textContent).toBe(
    'Back to window',
  );
  expect(within(stageCard()).queryByRole('button', { name: 'Play' })).toBeNull();
});

test('arrow keys on the title move the window to the next corner; Shift and arrows change its width', async () => {
  const shown = await showWindow({ stored: { 'app.stageCard.desktop': { mode: 'card' } } });
  giveSizes(stageCard());
  const title = within(stageCard()).getByRole('heading', { name: 'Stage' });

  fireEvent.keyDown(title, { key: 'ArrowDown' });
  fireEvent.keyDown(title, { key: 'ArrowLeft' });
  fireEvent.keyDown(title, { key: 'ArrowRight', shiftKey: true });

  expect(lastWritten(shown.written, 'app.stageCard.desktop')).toEqual({
    mode: 'card',
    corner: 'bottom-left',
    width: 316,
  });
  expect(stageCard().style.left).toBe('16px');
});

test('a window dropped after a drag snaps to the nearest corner', async () => {
  const shown = await showWindow();
  giveSizes(stageCard());
  const header = within(stageCard()).getByRole('heading', { name: 'Stage' });

  // happy-dom puts the card at 0, 0; dragged to the lower right quarter, it lands in that corner.
  fireEvent.pointerDown(header, { button: 0, pointerId: 1, clientX: 0, clientY: 0 });
  fireEvent.pointerMove(header, { pointerId: 1, clientX: 600, clientY: 300 });
  expect(stageCard().style.left).toBe('600px');
  fireEvent(header, new Event('lostpointercapture', { bubbles: true }));

  expect(lastWritten(shown.written, 'app.stageCard.desktop')).toEqual({
    mode: 'card',
    corner: 'bottom-right',
  });
  expect(stageCard().style.right).toBe('16px');
  expect(stageCard().style.bottom).toBe('64px');
});

test('in a right corner the grip faces the workspace, so dragging it left makes the window wider', async () => {
  const stored = { 'app.stageCard.desktop': { mode: 'card', corner: 'top-right' } };
  const shown = await showWindow({ stored });
  giveSizes(stageCard());
  const grip = stageCard().querySelector('.rbs-card-resize');
  if (grip === null) throw new Error('The stage window has no resize grip');

  const down = { button: 0, pointerId: 1, clientX: 400, clientY: 0 };
  // A press the app leaves to the browser would select the text the pointer passes over.
  expect(fireEvent.pointerDown(grip, down)).toBe(false);
  fireEvent.pointerMove(grip, { pointerId: 1, clientX: 360, clientY: 0 });
  fireEvent(grip, new Event('lostpointercapture', { bubbles: true }));

  expect(lastWritten(shown.written, 'app.stageCard.desktop')).toEqual({
    mode: 'card',
    corner: 'top-right',
    width: 340,
  });
});

test('right to left, the window starts in the top left corner', async () => {
  onTestFinished(() => {
    document.documentElement.dir = '';
  });
  const english = makeLanguageFiles(BASE_ENGLISH, { sea: SEA_WORDS });
  const rightToLeft = makeFindText(makePseudoLanguage('en-x-rtl', english), english);

  await showWindow({ findText: rightToLeft });

  expect(stageCard().dataset.corner).toBe('top-left');
});

const NET_BUTTON: PieceDefinition = {
  name: 'net',
  space: 'stage.buttons',
  order: 10,
  label: 'sea.net',
  icon: 'grid',
  act: (api) => {
    api.notify('net');
  },
};

test('a stage.buttons piece shows in the stage header, before minimize', async () => {
  await showWindow({
    contents: { ...SEA_WITH_PIECES, pieces: [...(SEA_WITH_PIECES.pieces ?? []), NET_BUTTON] },
  });

  const header = within(stageCard())
    .getAllByRole('button')
    .map((button) => button.getAttribute('aria-label'));

  expect(header.slice(0, 3)).toEqual(['Net', 'Minimize the stage', 'Maximize the stage']);
});

test('a stage.buttons piece stays in the header in full screen', async () => {
  await showWindow({
    stored: { 'app.stageCard.desktop': { mode: 'full' } },
    contents: { ...SEA_WITH_PIECES, pieces: [...(SEA_WITH_PIECES.pieces ?? []), NET_BUTTON] },
  });

  expect(within(stageCard()).getByRole('button', { name: 'Net' })).toBeDefined();
});

test('a stage button shows as its watchButton says: greyed with why, then hidden', async () => {
  let show: (state: PieceButtonState) => void = () => undefined;
  const watched: PieceDefinition = {
    ...NET_BUTTON,
    watchButton: (_api, tell) => {
      show = tell;
      return () => undefined;
    },
  };
  await showWindow({
    contents: { ...SEA_WITH_PIECES, pieces: [...(SEA_WITH_PIECES.pieces ?? []), watched] },
  });

  act(() => {
    show({ kind: 'greyed', why: 'The net is wet.' });
  });
  const net = within(stageCard()).getByRole('button', { name: 'Net' });
  expect(net.getAttribute('aria-description')).toBe('The net is wet.');
  act(() => {
    show({ kind: 'hidden' });
  });

  expect(within(stageCard()).queryByRole('button', { name: 'Net' })).toBeNull();
});

const MENU_NAME = 'Nets';

// Like a menu a header button opens: drawn on the page, outside the header.
const NET_MENU: PieceDefinition = {
  ...NET_BUTTON,
  act: undefined,
  view: () => createPortal(<div role="listbox" aria-label={MENU_NAME} />, document.body),
};

test('a press in a menu a stage button opened does not drag the stage window', async () => {
  await showWindow({
    contents: { ...SEA_WITH_PIECES, pieces: [...(SEA_WITH_PIECES.pieces ?? []), NET_MENU] },
  });
  giveSizes(stageCard());
  const menu = screen.getByRole('listbox', { name: MENU_NAME });
  const leftBefore = stageCard().style.left;

  fireEvent.pointerDown(menu, { button: 0, pointerId: 1, clientX: 0, clientY: 0 });
  // The header would hold the pointer during a drag, so the move comes to it.
  const header = stageCard().querySelector('.rbs-card-header');
  if (header === null) throw new Error('The stage window has no header');
  fireEvent.pointerMove(header, { pointerId: 1, clientX: 600, clientY: 300 });

  expect(stageCard().style.left).toBe(leftBefore);
});
