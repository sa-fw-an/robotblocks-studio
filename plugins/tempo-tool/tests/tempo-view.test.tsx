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

test("the metronome's track rounds its corners like the window's controls", async () => {
  await showTempo();

  const track = screen.getByRole('group', { name: 'Metronome 1' }).querySelector('rect');

  expect(track?.style.rx).toBe('var(--rbs-radius-control)');
});

test('a typed tempo counts when Enter is pressed', async () => {
  await showTempo();
  const box = screen.getByRole('spinbutton', { name: 'Beats per minute' });

  fireEvent.change(box, { target: { value: '144' } });
  fireEvent.keyDown(box, { key: 'Enter' });

  expect(tempoOf('Metronome 1')).toBe('144');
});

test('Make blocks writes a set-tempo per metronome in one edit step', async () => {
  const record = await showTempo(TWO_TEMPO_BLOCKS);

  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));

  expect(record.applied).toHaveLength(1);
  expect(record.written).toEqual([
    [
      { name: 'music.set-tempo', slots: { bpm: 120, 'beat-value': '1/4' } },
      { name: 'music.set-tempo', slots: { bpm: 60, 'beat-value': '1/4' } },
    ],
  ]);
});

test('Make blocks keeps each tempo block’s beat value, so 120 eighth notes a minute stays as fast', async () => {
  const eighths: FoundBlock[] = [
    { id: 'b1', block: { name: 'music.set-tempo', slots: { bpm: 120, 'beat-value': '1/8' } } },
  ];
  const record = await showTempo(eighths);

  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));

  expect(record.written).toEqual([
    [{ name: 'music.set-tempo', slots: { bpm: 120, 'beat-value': '1/8' } }],
  ]);
});

test('Play comes first in the action bar and turns into Stop while it plays', async () => {
  await showTempo();
  const play = screen.getAllByRole('button')[0];

  expect(play?.textContent).toBe('Play');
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

test('after Make blocks the status line says undo takes them back', async () => {
  await showTempo();

  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));

  expect(screen.getByRole('status').textContent).toBe(
    'Made the set tempo blocks. Undo takes them back.',
  );
});

test('Enter keeps the focus in the tempo box', async () => {
  await showTempo();
  const box = screen.getByRole('spinbutton', { name: 'Beats per minute' });
  box.focus();

  fireEvent.change(box, { target: { value: '144' } });
  fireEvent.keyDown(box, { key: 'Enter' });

  expect(document.activeElement).toBe(box);
  expect(box.isConnected).toBe(true);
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

test('changing the tempo while it plays keeps the clicks a beat apart', async () => {
  vi.useFakeTimers();
  const record = await showTempo();
  fireEvent.click(screen.getByRole('button', { name: 'Play' }));
  act(() => {
    vi.advanceTimersByTime(60_000);
  });
  const clicksBefore = record.played.length;

  for (const bpm of ['91', '92', '93', '94', '95']) {
    fireEvent.change(screen.getByRole('slider', { name: 'Tempo' }), { target: { value: bpm } });
    act(() => {
      vi.advanceTimersByTime(20);
    });
  }

  expect(clicksBefore).toBeGreaterThan(80);
  expect(record.played.length - clicksBefore).toBeLessThanOrEqual(1);
});
