// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import type { Project } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import { showTempo, showTempoIn } from './show-tempo';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const LINK = 'Live link to the program';

// A fresh program each time: the live link changes it.
function oneTempoBlock(): Project['blocks'] {
  return { b1: { name: 'music.master-tempo', slots: { bpm: 100, 'beat-value': '1/4' } } };
}

function tempoShown(): string {
  return screen.getByRole<HTMLInputElement>('spinbutton', { name: 'Beats per minute' }).value;
}

function pressKey(key: string, more: KeyboardEventInit = {}): void {
  fireEvent.keyDown(screen.getByRole('group', { name: 'Metronome 1' }), { key, ...more });
}

test("the tool opens at the tempo of the program's only tempo block, and updates that block instead of adding one", async () => {
  const blocks = oneTempoBlock();
  const record = await showTempoIn({ blocks });
  expect(tempoShown()).toBe('100');

  fireEvent.click(screen.getByRole('button', { name: 'Faster' }));
  expect(blocks.b1?.slots?.bpm).toBe(100);
  fireEvent.click(screen.getByRole('button', { name: 'Update blocks' }));

  expect(blocks.b1).toEqual({
    name: 'music.master-tempo',
    slots: { bpm: 110, 'beat-value': '1/4' },
  });
  expect(record.written).toEqual([]);
  expect(screen.getByRole('status').textContent).toContain('Updated the tempo blocks');
});

test('a tempo typed in the block shows in the tool, so Update blocks never puts the old one back', async () => {
  const blocks = oneTempoBlock();
  const record = await showTempoIn({ blocks });
  fireEvent.click(screen.getByRole('button', { name: 'Faster' }));

  blocks.b1 = { name: 'music.master-tempo', slots: { bpm: 60, 'beat-value': '1/4' } };
  await act(async () => {
    record.tellProjectChanged();
    await Promise.resolve();
  });
  expect(tempoShown()).toBe('60');
  cleanup();

  blocks.b1 = { name: 'music.master-tempo', slots: { bpm: 80, 'beat-value': '1/4' } };
  const setup = [{ id: 'b2', block: { name: 'music.set-tempo', slots: { bpm: 90 } } }];
  await showTempoIn({ setup, blocks, saved: record.kept.at(-1) });
  expect(tempoShown()).toBe('80');
});

test('with the live link on, each change is typed in the block at once', async () => {
  const blocks = oneTempoBlock();
  await showTempoIn({ blocks });
  fireEvent.click(screen.getByRole('switch', { name: LINK }));

  fireEvent.click(screen.getByRole('button', { name: 'Slower' }));

  expect(blocks.b1?.slots?.bpm).toBe(90);
  expect(tempoShown()).toBe('90');
});

test('the live link comes back on, and shows a tempo typed in the block since', async () => {
  const saved = {
    metronomes: [{ bpm: 80, beatValue: '1/4' }],
    setup: [{ bpm: 100, beatValue: '1/4' }],
    made: [],
    isLinked: true,
  };

  await showTempoIn({ blocks: oneTempoBlock(), saved });

  expect(screen.getByRole<HTMLInputElement>('switch', { name: LINK }).checked).toBe(true);
  expect(tempoShown()).toBe('100');
});

test('with no tempo block in the program the live link is off and says what it needs', async () => {
  await showTempo();

  const link = screen.getByRole<HTMLInputElement>('switch', { name: LINK });

  expect(link.disabled).toBe(true);
  expect(screen.getByText(/Press Make blocks first/)).toBeTruthy();
});

test('Up and Down change the tempo by 1, and with Shift by a tenth', async () => {
  await showTempo();

  pressKey('ArrowUp');
  expect(tempoShown()).toBe('91');
  pressKey('ArrowDown', { shiftKey: true });
  expect(tempoShown()).toBe('82');
});

test('T taps the tempo, but not while a tempo is typed', async () => {
  await showTempo();
  let now = 1000;
  vi.spyOn(performance, 'now').mockImplementation(() => now);

  fireEvent.keyDown(screen.getByRole('spinbutton'), { key: 't', code: 'KeyT' });
  expect(screen.getByRole('button', { name: 'Tap' })).toBeTruthy();
  pressKey('t', { code: 'KeyT' });
  expect(screen.getByRole('button', { name: 'Tap again' })).toBeTruthy();
  now = 1500;
  pressKey('t', { code: 'KeyT' });

  expect(tempoShown()).toBe('120');
});
