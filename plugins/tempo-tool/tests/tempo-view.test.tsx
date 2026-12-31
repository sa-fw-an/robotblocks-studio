// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { FoundBlock } from '../../tools/services';
import { showTempo, showTempoIn } from './show-tempo';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const TWO_TEMPO_BLOCKS: FoundBlock[] = [
  { id: 'b2', block: { name: 'music.master-tempo', slots: { bpm: 120, 'beat-value': '1/4' } } },
  { id: 'b3', block: { name: 'music.note', slots: { value: '1/4' } } },
  { id: 'b4', block: { name: 'music.set-tempo', slots: { bpm: 60, 'beat-value': '1/4' } } },
];

function tempoOf(metronome: string): string {
  const row = screen.getByRole('group', { name: metronome });
  return within(row).getByRole<HTMLInputElement>('spinbutton', { name: 'Beats per minute' }).value;
}

test('each tempo block in the tool block gives one metronome at its tempo', async () => {
  await showTempo(TWO_TEMPO_BLOCKS);

  expect(tempoOf('Metronome 1')).toBe('120');
  expect(tempoOf('Metronome 2')).toBe('60');
});

test("with no tempo blocks there is one metronome at the project's tempo", async () => {
  await showTempoIn({ projectTempo: 120 });

  expect(tempoOf('Metronome 1')).toBe('120');
  expect(screen.queryByRole('group', { name: 'Metronome 2' })).toBeNull();
});

test('Faster speeds a metronome up by a tenth and keeps it in the project', async () => {
  const record = await showTempo();

  fireEvent.click(screen.getByRole('button', { name: 'Faster' }));

  expect(tempoOf('Metronome 1')).toBe('99');
  expect(record.kept).toEqual([
    {
      metronomes: [{ bpm: 99, beatValue: '1/4' }],
      setup: [{ bpm: 90, beatValue: '1/4' }],
      made: [],
      isLinked: false,
    },
  ]);
});

test('the tempos kept in the project come back, until the tempo blocks change', async () => {
  const kept = {
    metronomes: [{ bpm: 99, beatValue: '1/4' }],
    setup: [{ bpm: 90, beatValue: '1/4' }],
  };

  await showTempo([], kept);
  expect(tempoOf('Metronome 1')).toBe('99');
  cleanup();
  await showTempoIn({ saved: kept, projectTempo: 120 });
  expect(tempoOf('Metronome 1')).toBe('99');
  cleanup();
  await showTempo(TWO_TEMPO_BLOCKS, kept);

  expect(tempoOf('Metronome 1')).toBe('120');
});

test('changing one of two tempo blocks keeps the other metronome as it was left', async () => {
  const record = await showTempo(TWO_TEMPO_BLOCKS);
  const [faster] = screen.getAllByRole('button', { name: 'Faster' });
  if (faster !== undefined) fireEvent.click(faster);
  cleanup();

  const changed = { id: 'b4', block: { name: 'music.set-tempo', slots: { bpm: 70 } } };
  await showTempo([...TWO_TEMPO_BLOCKS.slice(0, 2), changed], record.kept.at(-1));

  expect(tempoOf('Metronome 1')).toBe('132');
  expect(tempoOf('Metronome 2')).toBe('70');
});

test('a typed tempo counts when Enter is pressed, and the box keeps the focus', async () => {
  await showTempo();
  const box = screen.getByRole('spinbutton', { name: 'Beats per minute' });
  box.focus();
  fireEvent.change(box, { target: { value: '144' } });
  fireEvent.keyDown(box, { key: 'Enter' });

  expect(tempoOf('Metronome 1')).toBe('144');
  expect(document.activeElement).toBe(box);
  expect(box.isConnected).toBe(true);
});

test('Make blocks writes a set-tempo per metronome, with its own beat value, in one edit step', async () => {
  const setTempo = (bpm: number, value: string) => ({
    name: 'music.set-tempo',
    slots: { bpm, 'beat-value': value },
  });
  const record = await showTempo([
    { id: 'b1', block: setTempo(120, '1/4') },
    { id: 'b2', block: setTempo(60, '1/8') },
  ]);
  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));

  expect(record.applied).toHaveLength(1);
  expect(record.written).toEqual([[setTempo(120, '1/4'), setTempo(60, '1/8')]]);
  expect(screen.getByRole('status').textContent).toBe(
    'Made the set tempo blocks. Undo takes them back.',
  );
});

test('Play turns into Stop while it plays', async () => {
  await showTempo();
  fireEvent.click(screen.getByRole('button', { name: 'Play' }));

  expect(screen.getByRole('button', { name: 'Stop' })).toBeTruthy();
  expect(screen.getByRole('status').textContent).toContain('Playing');
});

test('the slider sets the tempo and the card names it', async () => {
  await showTempo();

  fireEvent.change(screen.getByRole('slider', { name: 'Tempo' }), { target: { value: '180' } });

  expect(tempoOf('Metronome 1')).toBe('180');
  expect(screen.getByText('Presto: very fast')).toBeTruthy();
});

test('a typed tempo that is too slow shows the slowest again, even when it was 30 before', async () => {
  await showTempo([
    { id: 'b1', block: { name: 'music.set-tempo', slots: { bpm: 30, 'beat-value': '1/4' } } },
  ]);
  const box = screen.getByRole('spinbutton', { name: 'Beats per minute' });

  fireEvent.change(box, { target: { value: '10' } });
  fireEvent.blur(box);

  expect(tempoOf('Metronome 1')).toBe('30');
});

function setSlider(bpm: number): void {
  fireEvent.change(screen.getByRole('slider', { name: 'Tempo' }), {
    target: { value: String(bpm) },
  });
}

function wait(milliseconds: number): void {
  act(() => {
    vi.advanceTimersByTime(milliseconds);
  });
}

test('changing the tempo while it plays keeps the clicks a beat apart', async () => {
  vi.useFakeTimers();
  const record = await showTempo();
  fireEvent.click(screen.getByRole('button', { name: 'Play' }));
  wait(60_000);
  const changedAt = performance.now() / 1000;
  const clicksBefore = record.clicks.filter((at) => at <= changedAt).length;

  for (const bpm of [91, 92, 93, 94, 95]) {
    setSlider(bpm);
    wait(20);
  }

  const now = performance.now() / 1000;
  expect(clicksBefore).toBeGreaterThan(80);
  expect(record.clicks.filter((at) => at <= now).length - clicksBefore).toBeLessThanOrEqual(1);
});

test('no click sounds after Stop, though some were booked ahead', async () => {
  vi.useFakeTimers();
  const record = await showTempo();
  setSlider(240);
  fireEvent.click(screen.getByRole('button', { name: 'Play' }));
  wait(1000);
  const booked = record.clicks.length;

  fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
  const stoppedAt = performance.now() / 1000;
  wait(5000);

  expect(record.clicks.length).toBeLessThan(booked);
  expect(Math.max(...record.clicks)).toBeLessThanOrEqual(stoppedAt);
});
