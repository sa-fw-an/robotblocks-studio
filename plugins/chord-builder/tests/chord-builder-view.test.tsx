// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { showChordBuilder, TEMPO } from './show-chord-builder';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const SET_KEY_G = {
  id: 'k1',
  block: { name: 'music.set-key', slots: { key: 'G', mode: 'major' } },
};
const BEAT_MILLISECONDS = 60_000 / TEMPO;

function beat(bar: number, number: number, chord: string): HTMLElement {
  return screen.getByRole('button', {
    name: `Bar ${String(bar)}, beat ${String(number)}: ${chord}`,
  });
}

function pickChord(chord: string): void {
  fireEvent.click(within(screen.getByRole('group', { name: 'Chord to place' })).getByText(chord));
}

test('the grid has 4 beats for each bar of the tool block', async () => {
  await showChordBuilder({ bars: 3 });

  const grid = screen.getByRole('table', { name: 'Chord progression' });
  expect(within(grid).getAllByRole('button')).toHaveLength(12);
});

test('picking 3 beats a bar gives each bar 3 beats', async () => {
  await showChordBuilder({ bars: 2 });

  fireEvent.change(screen.getByRole('combobox', { name: 'Beats in a bar' }), {
    target: { value: '3' },
  });

  const grid = screen.getByRole('table', { name: 'Chord progression' });
  expect(within(grid).getAllByRole('button')).toHaveLength(6);
});

test('a set-key block inside the tool block picks the key it starts in', async () => {
  await showChordBuilder({ setup: [SET_KEY_G] });

  expect(screen.getByRole('combobox', { name: 'Key' })).toHaveProperty('value', 'major G');
});

test('a set-key block that says minor opens the tool in that minor key, with its chords', async () => {
  const setKeyMinor = {
    id: 'k1',
    block: { name: 'music.set-key', slots: { key: 'F#', mode: 'minor' } },
  };

  await showChordBuilder({ setup: [setKeyMinor] });

  expect(screen.getByRole('combobox', { name: 'Key' })).toHaveProperty('value', 'minor F#');
  const chords = within(screen.getByRole('group', { name: 'Chord to place' })).getAllByRole(
    'button',
  );
  expect(chords.map((chord) => chord.textContent)).toEqual([
    'i',
    'ii°',
    'III',
    'iv',
    'v',
    'V',
    'V7',
    'VI',
    'VII',
    'vii°',
  ]);
});

test('changing to a minor key moves the placed chords to their minor numerals', async () => {
  await showChordBuilder({ bars: 1 });
  fireEvent.click(beat(1, 1, 'empty'));

  fireEvent.change(screen.getByRole('combobox', { name: 'Key' }), {
    target: { value: 'minor A' },
  });

  expect(beat(1, 1, 'i').textContent).toBe('i');
});

test('picking a chord plays all its notes together', async () => {
  const record = await showChordBuilder();

  pickChord('V7');

  expect(record.played).toHaveLength(4);
  expect(record.played[0]?.hz).toBeCloseTo(392);
});

test('pressing a beat places the picked chord, plays it and keeps it for its tool block', async () => {
  const record = await showChordBuilder({ bars: 1 });
  pickChord('IV');

  fireEvent.click(beat(1, 2, 'empty'));

  expect(beat(1, 2, 'IV').textContent).toBe('IV');
  expect(record.played).toHaveLength(6);
  expect(record.unsavedWork).toEqual([true]);
  expect(record.keptWork.at(-1)).toEqual({
    tonic: 'C',
    mode: 'major',
    beatsPerBar: 4,
    beats: ['', 'IV', '', ''],
  });
});

test('pressing a beat that holds the picked chord empties it again', async () => {
  await showChordBuilder();
  fireEvent.click(beat(1, 1, 'empty'));

  fireEvent.click(beat(1, 1, 'I'));

  expect(beat(1, 1, 'empty').textContent).toBe('');
});

test('the chords kept for its tool block come back when the tool opens', async () => {
  await showChordBuilder({ savedWork: { tonic: 'D', mode: 'major', beats: ['vi', '', '', 'V'] } });

  expect(screen.getByRole('combobox', { name: 'Key' })).toHaveProperty('value', 'major D');
  expect(beat(1, 1, 'vi')).toBeDefined();
  expect(beat(1, 4, 'V')).toBeDefined();
});

test('chords kept for the whole tool, not for its tool block, do not come back', async () => {
  const record = await showChordBuilder({ saved: { tonic: 'D', mode: 'major', beats: ['vi'] } });
  fireEvent.click(beat(1, 1, 'empty'));

  expect(screen.getByRole('combobox', { name: 'Key' })).toHaveProperty('value', 'major C');
  expect(record.keptForTool).toEqual([]);
});

test('"Every tool that writes blocks undoes in one step": Make blocks writes the progression in one edit step', async () => {
  const record = await showChordBuilder({ bars: 1, setup: [SET_KEY_G] });
  fireEvent.click(beat(1, 1, 'empty'));

  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));

  expect(record.applied).toHaveLength(1);
  expect(record.applied[0]?.label).toBe('chord-builder.steps.makeChords');
  const [setKey, , chord, rest] = record.written[0] ?? [];
  expect(setKey?.slots).toEqual({ key: 'G', mode: 'major' });
  expect(chord?.inside?.do?.map((pitch) => pitch.slots?.pitch)).toEqual([
    { name: 'G', octave: 4 },
    { name: 'B', octave: 4 },
    { name: 'D', octave: 5 },
  ]);
  expect(rest?.inside?.do).toEqual([{ name: 'music.rest' }]);
  expect(record.written[0]).toHaveLength(6);
  expect(record.unsavedWork.at(-1)).toBe(false);
});

test('Play plays each chord on its own beat and skips an empty beat', async () => {
  const record = await showChordBuilder({ bars: 1 });
  fireEvent.click(beat(1, 1, 'empty'));
  pickChord('V');
  fireEvent.click(beat(1, 3, 'empty'));
  vi.useFakeTimers();
  record.played.length = 0;

  fireEvent.click(screen.getByRole('button', { name: 'Play' }));
  expect(record.played).toHaveLength(3);
  act(() => {
    vi.advanceTimersByTime(BEAT_MILLISECONDS);
  });
  expect(record.played).toHaveLength(3);
  act(() => {
    vi.advanceTimersByTime(BEAT_MILLISECONDS);
  });

  expect(record.played).toHaveLength(6);
  expect(record.played.at(-1)?.length).toBe(BEAT_MILLISECONDS / 1000);
});

test('picking a key writes it into the tool block’s set-key in one edit step, so reopening shows it', async () => {
  const record = await showChordBuilder({ setup: [SET_KEY_G] });

  fireEvent.change(screen.getByRole('combobox', { name: 'Key' }), {
    target: { value: 'minor D' },
  });

  expect(record.applied).toHaveLength(1);
  expect(record.applied[0]?.label).toBe('chord-builder.steps.changeKey');
  expect(record.applied[0]?.changes).toEqual([
    { kind: 'setSlot', id: 'k1', slot: 'key', before: 'G', after: 'D' },
    { kind: 'setSlot', id: 'k1', slot: 'mode', before: 'major', after: 'minor' },
  ]);
});

test('with no set-key inside the tool block, picking a key changes only the tool', async () => {
  const record = await showChordBuilder();

  fireEvent.change(screen.getByRole('combobox', { name: 'Key' }), {
    target: { value: 'minor D' },
  });

  expect(record.applied).toEqual([]);
  expect(record.keptWork.at(-1)).toMatchObject({ tonic: 'D', mode: 'minor' });
});

test('the key list offers C flat major', async () => {
  await showChordBuilder();

  expect(screen.getByRole('option', { name: 'C♭ major' })).toBeDefined();
});

test('a set-key block in dorian opens the tool in that dorian key, with its chords', async () => {
  const setKeyDorian = {
    id: 'k1',
    block: { name: 'music.set-key', slots: { key: 'D', mode: 'dorian' } },
  };

  await showChordBuilder({ setup: [setKeyDorian] });

  expect(screen.getByRole('combobox', { name: 'Key' })).toHaveProperty('value', 'dorian D');
  const chords = within(screen.getByRole('group', { name: 'Chord to place' })).getAllByRole(
    'button',
  );
  expect(chords.map((chord) => chord.textContent)).toEqual([
    'i',
    'ii',
    'III',
    'IV',
    'v',
    'vi°',
    'VII',
  ]);
});

test('picking a famous progression fills the beats with its chords and keeps it', async () => {
  const record = await showChordBuilder({ bars: 1 });

  fireEvent.change(screen.getByRole('combobox', { name: 'Famous progressions' }), {
    target: { value: 'pop' },
  });

  expect(beat(1, 2, 'V')).toBeDefined();
  expect(beat(1, 4, 'IV')).toBeDefined();
  expect(record.keptWork.at(-1)).toMatchObject({ beats: ['I', 'V', 'vi', 'IV'] });
});
