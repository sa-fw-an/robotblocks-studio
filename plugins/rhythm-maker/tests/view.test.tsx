// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { PlainValue, ToolWindow } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import { RhythmMakerView } from '../tools/rhythm-maker-view';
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
  const unsavedWork: boolean[] = [];
  const kept: PlainValue[] = [];
  const toolWindow: ToolWindow = {
    openedFrom: undefined,
    mode: 'floating',
    saved: oldSaved,
    save: () => undefined,
    savedWork: saved,
    saveWork: (value) => kept.push(value),
    setUnsavedWork: (hasUnsavedWork) => unsavedWork.push(hasUnsavedWork),
    close: () => undefined,
  };
  render(<RhythmMakerView api={started.api} toolWindow={toolWindow} />);
  return { ...started, unsavedWork, kept };
}

function piece(name: string): HTMLElement {
  return screen.getByRole('button', { name });
}

function pieceNames(): (string | null)[] {
  return screen
    .getAllByRole('button', { name: /^snare, piece/ })
    .map((button) => button.getAttribute('aria-label'));
}

test('in Split mode a click cuts a piece in 2, or in as many parts as the number box says', async () => {
  await showRhythmMaker();

  fireEvent.click(piece('snare, piece 1, 1'));
  fireEvent.change(screen.getByRole('spinbutton', { name: 'Parts' }), { target: { value: '3' } });
  fireEvent.click(piece('snare, piece 2, 1/2'));

  expect(pieceNames()).toEqual([
    'snare, piece 1, 1/2',
    'snare, piece 2, 1/6',
    'snare, piece 3, 1/6',
    'snare, piece 4, 1/6',
  ]);
});

test('the rulers are remembered: closing the window and opening it again brings them back', async () => {
  const { kept } = await showRhythmMaker();
  fireEvent.click(piece('snare, piece 1, 1'));
  cleanup();

  await showRhythmMaker(undefined, kept.at(-1));

  expect(pieceNames()).toEqual(['snare, piece 1, 1/2', 'snare, piece 2, 1/2']);
});

test('rulers kept by v0.8.9, in its one tool-wide setting, come back for their tool block', async () => {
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
  fireEvent.click(screen.getByRole('radio', { name: 'Rest' }));
  fireEvent.click(piece('snare, piece 2, 1/2'));
  expect(pieceNames()).toEqual(['snare, piece 1, 1/2', 'snare, piece 2, 1/2, rest']);
  fireEvent.click(screen.getByRole('radio', { name: 'Join' }));
  fireEvent.click(piece('snare, piece 1, 1/2'));
  expect(pieceNames()).toEqual(['snare, piece 1, 1']);

  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect(pieceNames()).toEqual(['snare, piece 1, 1/2', 'snare, piece 2, 1/2, rest']);
});

test('Save drum machine applies one edit step for every ruler, then the window has no unsaved work', async () => {
  const { asked, unsavedWork } = await showRhythmMaker();

  fireEvent.click(piece('kick, piece 1, 1'));
  fireEvent.click(screen.getByRole('button', { name: 'Save drum machine' }));

  expect(asked.applied).toHaveLength(1);
  const actions = asked.applied[0]?.changes.filter((change) => change.kind === 'addStack');
  expect(actions).toHaveLength(2);
  expect(unsavedWork).toEqual([true, false]);
  expect(asked.announced).toEqual(['Saved as blocks.']);
});

test('Play all plays every ruler from the start and goes round again until Stop, rests staying silent', async () => {
  const { asked } = await showRhythmMaker();
  fireEvent.click(piece('kick, piece 1, 1'));
  fireEvent.click(screen.getByRole('radio', { name: 'Rest' }));
  fireEvent.click(piece('kick, piece 2, 1/2'));
  vi.useFakeTimers();

  fireEvent.click(screen.getByRole('button', { name: 'Play all' }));
  act(() => {
    vi.advanceTimersByTime(WHOLE_NOTE_MS * 1.5);
  });
  fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
  act(() => {
    vi.advanceTimersByTime(WHOLE_NOTE_MS * 2);
  });

  const drums = asked.hits.map((hit) => hit.instrument);
  expect(drums).toEqual(['drums.snare', 'drums.kick', 'drums.snare', 'drums.kick']);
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

test('Tap counts in four hits, then splits the piece where the taps fell', async () => {
  const { asked } = await showRhythmMaker();
  vi.useFakeTimers();
  const now = vi.spyOn(performance, 'now');
  fireEvent.click(screen.getByRole('radio', { name: 'Tap' }));

  fireEvent.click(piece('snare, piece 1, 1'));
  now.mockReturnValue(0);
  act(() => {
    vi.advanceTimersByTime(WHOLE_NOTE_MS);
  });
  expect(asked.hits).toHaveLength(4);
  expect(screen.getByRole('status').textContent).toBe('Tap the piece now.');
  for (const quarters of [1, 2]) {
    now.mockReturnValue((WHOLE_NOTE_MS * quarters) / 4);
    fireEvent.click(piece('snare, piece 1, 1'));
  }
  act(() => {
    vi.advanceTimersByTime(WHOLE_NOTE_MS);
  });

  expect(pieceNames()).toEqual([
    'snare, piece 1, 1/4',
    'snare, piece 2, 1/4',
    'snare, piece 3, 1/2',
  ]);
});

function showCircle(): void {
  fireEvent.click(screen.getByRole('button', { name: 'Circle view' }));
}

test('Circle view shows each ruler as a ring of arcs in place of the rows, and turns back', async () => {
  await showRhythmMaker();

  showCircle();
  expect(screen.getByRole('group', { name: /^Rulers as rings/ })).toBeTruthy();
  expect(screen.queryByRole('list', { name: 'Rulers' })).toBeNull();
  expect(pieceNames()).toEqual(['snare, piece 1, 1']);
  showCircle();

  expect(screen.getByRole('list', { name: 'Rulers' })).toBeTruthy();
});

test('in the circle a click on an arc splits that ruler, and Join joins it, the same as the rows', async () => {
  await showRhythmMaker();
  showCircle();

  fireEvent.click(piece('snare, piece 1, 1'));
  expect(pieceNames()).toEqual(['snare, piece 1, 1/2', 'snare, piece 2, 1/2']);
  fireEvent.click(screen.getByRole('radio', { name: 'Join' }));
  fireEvent.click(piece('snare, piece 1, 1/2'));
  expect(pieceNames()).toEqual(['snare, piece 1, 1']);
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  showCircle();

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
