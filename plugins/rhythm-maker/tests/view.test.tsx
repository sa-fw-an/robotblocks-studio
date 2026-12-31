// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { makeToolWindowStandIn } from '@rbs/kernel';
import type { PlainValue, ToolWindow } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import { RhythmMakerView } from '../tools/rhythm-maker-view';
import { makeProject } from './projects';
import { startRhythmMaker } from './start-rhythm-maker';

// At the preview's 90 quarter notes a minute, a whole note lasts 8/3 seconds.
const WHOLE_NOTE_MS = 8000 / 3;

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

async function showRhythmMaker(bpm?: number, saved?: PlainValue, oldSaved?: PlainValue) {
  const started = await startRhythmMaker(undefined, bpm);
  const kept: PlainValue[] = [];
  const toolWindow: ToolWindow = {
    ...makeToolWindowStandIn(),
    saved: oldSaved,
    savedWork: saved,
    saveWork: (value) => kept.push(value),
  };
  render(<RhythmMakerView api={started.api} toolWindow={toolWindow} />);
  return { ...started, kept };
}

function piece(name: string): HTMLElement {
  return screen.getByRole('button', { name });
}

function pieceNames(): (string | null)[] {
  return screen
    .getAllByRole('button', { name: /^snare, piece/ })
    .map((button) => button.getAttribute('aria-label'));
}

// The number counts when the box is left, as when a person types and moves on.
function typeParts(value: string): void {
  const box = screen.getByRole('spinbutton', { name: 'Parts' });
  fireEvent.change(box, { target: { value } });
  fireEvent.blur(box);
}

test('in Split mode a click cuts a piece in 2, or in as many parts as the number box says', async () => {
  await showRhythmMaker();

  fireEvent.click(piece('snare, piece 1, 1'));
  typeParts('3');
  fireEvent.click(piece('snare, piece 2, 1/2'));

  expect(pieceNames()).toEqual([
    'snare, piece 1, 1/2',
    'snare, piece 2, 1/6',
    'snare, piece 3, 1/6',
    'snare, piece 4, 1/6',
  ]);
});

test('the Parts box lets 12 be typed one digit at a time, and an empty box goes back', async () => {
  await showRhythmMaker();
  const box = screen.getByRole<HTMLInputElement>('spinbutton', { name: 'Parts' });

  fireEvent.change(box, { target: { value: '1' } });
  expect(box.value).toBe('1');
  typeParts('12');
  expect(box.value).toBe('12');
  typeParts('');
  expect(box.value).toBe('12');
});

test('the rulers are remembered: closing the window and opening it again brings them back', async () => {
  const { kept } = await showRhythmMaker();
  fireEvent.click(piece('snare, piece 1, 1'));
  cleanup();

  await showRhythmMaker(undefined, kept.at(-1));

  expect(pieceNames()).toEqual(['snare, piece 1, 1/2', 'snare, piece 2, 1/2']);
});

test('rulers an older project keeps in one tool-wide setting come back for their tool block', async () => {
  const halves = [
    { value: '1/2', isRest: false },
    { value: '1/2', isRest: false },
  ];
  const wholeKick = [{ value: '1', isRest: false }];
  const old = {
    from: '',
    rulers: [
      { drum: 'snare', cells: halves },
      { drum: 'kick', cells: wholeKick },
    ],
  };

  await showRhythmMaker(undefined, undefined, old);

  expect(pieceNames().slice(0, 2)).toEqual(['snare, piece 1, 1/2', 'snare, piece 2, 1/2']);
});

test('Rest silences a piece, Join ties it to the next, and Undo takes each change back', async () => {
  await showRhythmMaker();
  expect(screen.getByRole('button', { name: 'Undo' }).hasAttribute('disabled')).toBe(true);

  fireEvent.click(piece('snare, piece 1, 1'));
  fireEvent.click(screen.getByRole('button', { name: 'Rest' }));
  fireEvent.click(piece('snare, piece 2, 1/2'));
  expect(pieceNames()).toEqual(['snare, piece 1, 1/2', 'snare, piece 2, 1/2, rest']);
  fireEvent.click(screen.getByRole('button', { name: 'Join' }));
  fireEvent.click(piece('snare, piece 1, 1/2'));
  expect(pieceNames()).toEqual(['snare, piece 1, 1']);

  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect(pieceNames()).toEqual(['snare, piece 1, 1/2', 'snare, piece 2, 1/2, rest']);
});

test('Save drum machine, in the ⋯ menu, applies one edit step for every ruler, and says what it made', async () => {
  const { asked } = await showRhythmMaker();
  fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Save drum machine' }));

  expect(asked.applied).toHaveLength(1);
  expect(asked.shown).toEqual(asked.applied[0]?.focus.slice(0, 1));
  const actions = asked.applied[0]?.changes.filter((change) => change.kind === 'addStack');
  expect(actions).toHaveLength(2);
  expect(screen.getByRole('status').textContent).toBe(
    'Made the drum machine actions. Undo in the top bar takes them back.',
  );
});

test('after Save rhythms the status line says what it made, until a ruler changes', async () => {
  await showRhythmMaker();

  fireEvent.click(screen.getByRole('button', { name: 'Save rhythms' }));
  const made = screen.getByRole('status').textContent;
  fireEvent.click(piece('kick, piece 1, 1'));

  expect(made).toBe('Made the rhythm action. Undo in the top bar takes it back.');
  expect(screen.getByRole('status').textContent).not.toBe(made);
});

test('Play all plays every ruler from the start and goes round again until Stop, rests staying silent', async () => {
  const { asked } = await showRhythmMaker();
  fireEvent.click(piece('kick, piece 1, 1'));
  fireEvent.click(screen.getByRole('button', { name: 'Rest' }));
  fireEvent.click(piece('kick, piece 1, 1/2'));
  vi.useFakeTimers();

  fireEvent.click(screen.getByRole('button', { name: 'Play all' }));
  act(() => {
    vi.advanceTimersByTime(WHOLE_NOTE_MS * 0.4);
  });
  expect(asked.hits.map((hit) => hit.instrument)).toEqual(['drums.snare']);
  act(() => {
    vi.advanceTimersByTime(WHOLE_NOTE_MS);
  });
  fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
  act(() => {
    vi.advanceTimersByTime(WHOLE_NOTE_MS * 2);
  });

  const drums = asked.hits.map((hit) => hit.instrument);
  expect(drums).toEqual(['drums.snare', 'drums.kick', 'drums.snare']);
  expect(screen.getByRole('button', { name: 'Play all' })).toBeTruthy();
});

test('the preview follows the project tempo: at 120 a whole note lasts 2 seconds', async () => {
  const { asked } = await showRhythmMaker(120);
  vi.useFakeTimers();

  fireEvent.click(screen.getByRole('button', { name: 'Play snare' }));
  act(() => {
    vi.advanceTimersByTime(10);
  });

  expect(asked.hits).toEqual([
    { channel: 'rhythm-maker', instrument: 'drums.snare', length: 2, volume: 50 },
  ]);
});

function showCircle(): void {
  fireEvent.click(screen.getByRole('button', { name: 'Circle view' }));
}

function showRows(): void {
  fireEvent.click(screen.getByRole('button', { name: 'Rows' }));
}

test('Circle view shows each ruler as a ring of arcs in place of the rows, and turns back', async () => {
  await showRhythmMaker();

  showCircle();
  expect(screen.getByRole('group', { name: /^Rulers as rings/ })).toBeTruthy();
  expect(screen.queryByRole('list', { name: 'Rulers' })).toBeNull();
  expect(pieceNames()).toEqual(['snare, piece 1, 1']);
  showRows();

  expect(screen.getByRole('list', { name: 'Rulers' })).toBeTruthy();
});

test('a ruler is named as the drum blocks name its drum, in rows and in the circle', async () => {
  const project = makeProject({
    t1: { name: 'rhythm-maker.rhythm-maker', inside: { do: 'd1' } },
    d1: { name: 'drums.set-drum', slots: { drum: 'hi-hat' } },
  });
  const { api } = await startRhythmMaker(project);
  const toolWindow = { ...makeToolWindowStandIn(), openedFrom: 't1' };
  render(<RhythmMakerView api={api} toolWindow={toolWindow} />);

  expect(piece('hi hat, piece 1, 1')).toBeTruthy();
  showCircle();
  expect(piece('hi hat, piece 1, 1')).toBeTruthy();
});

test('in the circle a click on an arc splits that ruler, and Join joins it, the same as the rows', async () => {
  await showRhythmMaker();
  showCircle();

  fireEvent.click(piece('snare, piece 1, 1'));
  expect(pieceNames()).toEqual(['snare, piece 1, 1/2', 'snare, piece 2, 1/2']);
  fireEvent.click(screen.getByRole('button', { name: 'Join' }));
  fireEvent.click(piece('snare, piece 1, 1/2'));
  expect(pieceNames()).toEqual(['snare, piece 1, 1']);
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  showRows();

  expect(pieceNames()).toEqual(['snare, piece 1, 1/2', 'snare, piece 2, 1/2']);
});

test('in the circle every arc is a Tab stop, and Enter or Space presses it', async () => {
  await showRhythmMaker();
  showCircle();
  expect(piece('snare, piece 1, 1').tabIndex).toBe(0);

  fireEvent.keyDown(piece('snare, piece 1, 1'), { key: 'Enter' });
  fireEvent.keyDown(piece('snare, piece 2, 1/2'), { key: ' ' });

  expect(pieceNames()).toEqual([
    'snare, piece 1, 1/2',
    'snare, piece 2, 1/4',
    'snare, piece 3, 1/4',
  ]);
});

test('in the circle the arc that sounds is lit while Play all plays', async () => {
  await showRhythmMaker();
  showCircle();
  vi.useFakeTimers();

  fireEvent.click(screen.getByRole('button', { name: 'Play all' }));
  act(() => {
    vi.advanceTimersByTime(10);
  });

  expect(piece('snare, piece 1, 1').getAttribute('data-state')).toBe('playing');
  expect(screen.getByRole('button', { name: 'Stop snare' })).toBeTruthy();
});

test('Play all is the first and only main action, and turns into Stop while it plays', async () => {
  await showRhythmMaker();
  vi.useFakeTimers();

  const main = screen.getByRole('button', { name: 'Play all' });
  fireEvent.click(main);
  act(() => {
    vi.advanceTimersByTime(10);
  });

  expect(document.querySelectorAll('.rbs-tool-main')).toHaveLength(1);
  expect(document.querySelector('.rbs-tool-actions button')).toBe(main);
  expect(main.textContent).toBe('Stop');
  expect(screen.getByRole('status').textContent).toBe('Playing. Press Stop to end.');
});

test('the status line counts the pieces and rests, and says what a click does in the chosen mode', async () => {
  await showRhythmMaker();
  fireEvent.click(piece('snare, piece 1, 1'));

  fireEvent.click(screen.getByRole('button', { name: 'Rest' }));
  fireEvent.click(piece('snare, piece 2, 1/2'));

  expect(screen.getByRole('status').textContent).toBe(
    'Pieces: 3, rests: 1. Click a piece to make it a rest. Click a rest to make it sound again.',
  );
});

test('Clear, in the ⋯ menu, puts the rulers back to the tool block’s setup', async () => {
  await showRhythmMaker();
  fireEvent.click(piece('snare, piece 1, 1'));

  fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Clear' }));

  expect(pieceNames()).toEqual(['snare, piece 1, 1']);
});

test('a ruler is as long as its share of the longest ruler, so the rulers line up in time', async () => {
  const rulers = [
    { sound: 'drums.snare', cells: [{ value: '1/2', isRest: false }] },
    { sound: 'drums.kick', cells: [{ value: '1', isRest: false }] },
  ];
  await showRhythmMaker(undefined, { rulers });

  const rows = screen
    .getByRole('list', { name: 'Rulers' })
    .querySelectorAll('.rhythm-maker-pieces');
  expect([...rows].map((row) => row.getAttribute('style'))).toEqual([
    'width: 50%;',
    'width: 100%;',
  ]);
});

// Lays the ruler's pieces side by side, 100 pixels each, as a browser would.
function layOut(names: string[]): void {
  names.forEach((name, index) => {
    vi.spyOn(piece(name), 'getBoundingClientRect').mockReturnValue(
      new DOMRect(index * 100, 0, 100, 40),
    );
  });
}

function drag(from: HTMLElement, fromX: number, toX: number): void {
  const moves = { bubbles: true, button: 0, pointerId: 1 };
  from.setPointerCapture = () => undefined;
  if (from.parentElement !== null) from.parentElement.setPointerCapture = () => undefined;
  fireEvent.pointerDown(from, { ...moves, clientX: fromX });
  fireEvent.pointerMove(from, { ...moves, clientX: toX });
  fireEvent.pointerUp(from, { ...moves, clientX: toX });
  fireEvent.click(from);
}

test('in Resize mode a drag moves the piece’s end in one change, and so do the arrow keys', async () => {
  await showRhythmMaker();
  fireEvent.click(piece('snare, piece 1, 1'));
  fireEvent.click(screen.getByRole('button', { name: 'Resize' }));
  layOut(['snare, piece 1, 1/2', 'snare, piece 2, 1/2']);

  drag(piece('snare, piece 1, 1/2'), 90, 140);
  expect(pieceNames()).toEqual(['snare, piece 1, 3/4', 'snare, piece 2, 1/4']);
  fireEvent.keyDown(piece('snare, piece 1, 3/4'), { key: 'ArrowLeft' });

  expect(pieceNames()).toEqual(['snare, piece 1, 11/16', 'snare, piece 2, 5/16']);
  fireEvent.keyDown(piece('snare, piece 1, 11/16'), { key: 'ArrowRight' });
  expect(pieceNames()).toEqual(['snare, piece 1, 3/4', 'snare, piece 2, 1/4']);
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect(pieceNames()).toEqual(['snare, piece 1, 1/2', 'snare, piece 2, 1/2']);
});

test('in Join mode a drag over the pieces joins them, and its click does not join more', async () => {
  await showRhythmMaker();
  typeParts('4');
  fireEvent.click(piece('snare, piece 1, 1'));
  fireEvent.click(screen.getByRole('button', { name: 'Join' }));
  layOut([1, 2, 3, 4].map((number) => `snare, piece ${String(number)}, 1/4`));

  drag(piece('snare, piece 1, 1/4'), 50, 150);

  expect(pieceNames()).toEqual([
    'snare, piece 1, 1/2',
    'snare, piece 2, 1/4',
    'snare, piece 3, 1/4',
  ]);
});
