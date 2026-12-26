// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { makeToolWindowStandIn } from '@rbs/kernel';
import type { PlainValue } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import { RhythmMakerView } from '../tools/rhythm-maker-view';
import { startRhythmMaker } from './start-rhythm-maker';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const COUNT_IN_BEATS = 4;

// Opens Tap mode in a project at 60, so a beat is one second, and starts the click.
async function startTapping() {
  const { api, asked } = await startRhythmMaker(undefined, 60);
  const now = vi.spyOn(performance, 'now').mockReturnValue(0);
  const setUnsavedWork = vi.fn();
  const view = (savedWork?: PlainValue) => (
    <RhythmMakerView
      api={api}
      toolWindow={{ ...makeToolWindowStandIn(), setUnsavedWork, savedWork }}
    />
  );
  const shown = render(view());
  fireEvent.click(screen.getByRole('button', { name: 'Tap' }));
  fireEvent.click(screen.getByRole('button', { name: 'Start tapping' }));
  // The click of this beat sounds.
  const hearBeat = (beat: number) => {
    now.mockReturnValue(beat * 1000);
    act(() => {
      asked.previews[0]?.showStep(beat + COUNT_IN_BEATS);
    });
  };
  const wait = (seconds: number) => {
    now.mockReturnValue(seconds * 1000);
  };
  const theyKeep = (work: PlainValue) => {
    shown.rerender(view(work));
  };
  return { asked, hearBeat, wait, setUnsavedWork, theyKeep };
}

function pieces(drum: string): (string | null)[] {
  return screen
    .getAllByRole('button', { name: new RegExp(`^${drum}, piece`) })
    .map((button) => button.textContent);
}

function status(): string | null {
  return screen.getByRole('status').textContent;
}

test('Start tapping counts in four clicks at the project’s tempo, then the click goes on', async () => {
  const { asked, hearBeat } = await startTapping();

  hearBeat(-3);
  expect(screen.getByRole('button', { name: '3' })).toBeTruthy();
  expect(status()).toBe('Counting in…');
  hearBeat(0);

  expect(screen.getByRole('button', { name: 'Tap here' })).toBeTruthy();
  const steps = asked.previews[0]?.steps ?? [];
  expect(steps[0]?.seconds).toBe(1);
  expect(steps.length).toBeGreaterThan(COUNT_IN_BEATS + 16);
  expect(steps[4]?.notes[0]?.hz).not.toBe(steps[3]?.notes[0]?.hz);
});

test('taps with Space become the ruler’s pieces as they fall, and Enter keeps them in one change', async () => {
  const { asked, hearBeat, wait } = await startTapping();
  hearBeat(0);
  const pad = screen.getByRole('button', { name: 'Tap here' });

  for (const at of [0.03, 0.98, 1.52]) {
    wait(at);
    fireEvent.keyDown(pad, { key: ' ' });
    fireEvent.keyDown(pad, { key: ' ', repeat: true });
    fireEvent.keyUp(pad, { key: ' ' });
  }
  expect(pieces('snare')).toEqual(['1/4', '1/8', '1/8']);
  fireEvent.keyDown(pad, { key: 'Enter' });

  expect(asked.hits).toHaveLength(3);
  expect(asked.previews[0]?.isStopped).toBe(true);
  expect(pieces('snare')).toEqual(['1/4', '1/8', '1/8']);
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect(pieces('snare')).toEqual(['1']);
});

test('a tap by pointer held down makes a long last piece', async () => {
  const { hearBeat, wait } = await startTapping();
  hearBeat(0);
  const pad = screen.getByRole('button', { name: 'Tap here' });

  fireEvent.pointerDown(pad);
  wait(1.9);
  fireEvent.pointerUp(pad);
  fireEvent.click(pad, { detail: 1 });
  fireEvent.click(screen.getByRole('button', { name: 'Keep rhythm' }));

  expect(pieces('snare')).toEqual(['1/2']);
});

test('Escape drops the taps and leaves the tool open', async () => {
  const { hearBeat } = await startTapping();
  hearBeat(0);
  const pad = screen.getByRole('button', { name: 'Tap here' });
  fireEvent.keyDown(pad, { key: ' ' });

  const isLeftForTheWindow = fireEvent.keyDown(pad, { key: 'Escape' });

  expect(isLeftForTheWindow).toBe(false);
  expect(pieces('snare')).toEqual(['1']);
  expect(screen.getByRole('button', { name: 'Start tapping' })).toBeTruthy();
});

test('a click on a ruler’s piece in Tap mode picks the ruler to tap into', async () => {
  await startTapping();
  fireEvent.keyDown(screen.getByRole('button', { name: '4' }), { key: 'Escape' });

  fireEvent.click(screen.getByRole('button', { name: 'kick, piece 1, 1' }));

  expect(screen.getByRole('button', { name: 'kick' }).getAttribute('aria-pressed')).toBe('true');
});

test('when the click runs out, what was tapped is kept', async () => {
  const { asked, hearBeat } = await startTapping();
  hearBeat(0);
  fireEvent.keyDown(screen.getByRole('button', { name: 'Tap here' }), { key: ' ' });

  act(() => {
    asked.previews[0]?.showStep(undefined);
  });

  expect(pieces('snare')).toEqual(['1/4']);
  expect(screen.getByRole('button', { name: 'Start tapping' })).toBeTruthy();
});

test('tapping is unsaved work until it is kept, and leaves a ruler someone else changed meanwhile', async () => {
  const { hearBeat, setUnsavedWork, theyKeep } = await startTapping();
  hearBeat(0);
  fireEvent.keyDown(screen.getByRole('button', { name: 'Tap here' }), { key: ' ' });
  expect(setUnsavedWork).toHaveBeenLastCalledWith(true);

  const half = { value: '1/2', isRest: false };
  const whole = { value: '1/1', isRest: false };
  theyKeep({
    rulers: [
      { sound: 'drums.snare', cells: [whole] },
      { sound: 'drums.kick', cells: [half, half] },
    ],
  });
  fireEvent.click(screen.getByRole('button', { name: 'Keep rhythm' }));

  expect(setUnsavedWork).toHaveBeenLastCalledWith(false);
  expect(pieces('snare')).toEqual(['1/4']);
  expect(pieces('kick')).toEqual(['1/2', '1/2']);
});
