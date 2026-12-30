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

// A dropdown is named by its label, then the words of its chosen option.
function pick(label: string, words: string): void {
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${label}`) }));
  fireEvent.click(screen.getByRole('option', { name: words }));
}

function pickChord(chord: string): void {
  fireEvent.click(within(screen.getByRole('group', { name: 'Chord to place' })).getByText(chord));
}

test('the grid has 4 beats for each bar of the tool block', async () => {
  await showChordBuilder({ bars: 3 });

  const grid = screen.getByRole('table', { name: 'Chord progression' });
  expect(within(grid).getAllByRole('button')).toHaveLength(12);
});

test('the beats run left to right in every language', async () => {
  await showChordBuilder({ bars: 1 });

  const grid = screen.getByRole('table', { name: 'Chord progression' });
  expect(grid.closest('[dir]')?.getAttribute('dir')).toBe('ltr');
});

test('picking 3 beats a bar gives each bar 3 beats', async () => {
  await showChordBuilder({ bars: 2 });

  fireEvent.click(
    within(screen.getByRole('group', { name: 'Beats in a bar' })).getByRole('button', {
      name: '3',
    }),
  );

  const grid = screen.getByRole('table', { name: 'Chord progression' });
  expect(within(grid).getAllByRole('button')).toHaveLength(6);
});

function pickBeats(beats: string): void {
  const choices = within(screen.getByRole('group', { name: 'Beats in a bar' }));
  fireEvent.click(choices.getByRole('button', { name: beats }));
}

test('chords that no longer fit are counted at the foot, kept, and come back with more beats', async () => {
  const savedWork = { tonic: 'C', mode: 'major', beats: ['I', '', 'V', 'vi'] };
  const record = await showChordBuilder({ bars: 1, savedWork });

  pickBeats('2');

  expect(screen.getByRole('status').textContent).toContain('Chords that no longer fit: 2.');
  expect(record.keptWork.at(-1)).toMatchObject({ beats: ['I', '', 'V', 'vi'] });
  pickBeats('4');
  expect(beat(1, 4, 'vi')).toBeDefined();
});

test('a set-key block inside the tool block picks the key it starts in', async () => {
  await showChordBuilder({ setup: [SET_KEY_G] });

  expect(screen.getByRole('button', { name: 'Key G major' })).toBeDefined();
});

test('a set-key block that says minor opens the tool in that minor key, with its chords', async () => {
  const setKeyMinor = {
    id: 'k1',
    block: { name: 'music.set-key', slots: { key: 'F#', mode: 'minor' } },
  };

  await showChordBuilder({ setup: [setKeyMinor] });

  expect(screen.getByRole('button', { name: 'Key F♯ minor' })).toBeDefined();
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

  pick('Key', 'A minor');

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
  expect(record.keptWork.at(-1)).toEqual({
    tonic: 'C',
    mode: 'major',
    beatsPerBar: 4,
    beats: ['', 'IV', '', ''],
    made: [],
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

  expect(screen.getByRole('button', { name: 'Key D major' })).toBeDefined();
  expect(beat(1, 1, 'vi')).toBeDefined();
  expect(beat(1, 4, 'V')).toBeDefined();
});

test('chords kept for the whole tool, not for its tool block, do not come back', async () => {
  const record = await showChordBuilder({ saved: { tonic: 'D', mode: 'major', beats: ['vi'] } });
  fireEvent.click(beat(1, 1, 'empty'));

  expect(screen.getByRole('button', { name: 'Key C major' })).toBeDefined();
  expect(record.keptForTool).toEqual([]);
});

test('after Make blocks the status line says what it made and that undo takes them back', async () => {
  await showChordBuilder({ bars: 1, setup: [SET_KEY_G] });
  fireEvent.click(beat(1, 1, 'empty'));

  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));

  expect(screen.getByRole('status').textContent).toBe(
    'Made the chord blocks. Undo takes them back.',
  );
});

test('pressing Make blocks again writes over the blocks made before, and says so', async () => {
  const record = await showChordBuilder({ bars: 1 });
  fireEvent.click(beat(1, 1, 'empty'));

  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));
  fireEvent.click(screen.getByRole('button', { name: 'Update blocks' }));

  expect(record.writtenOver).toEqual([[], ['new1']]);
  expect(record.shown).toEqual(['new1', 'new1']);
  expect(record.keptWork.at(-1)).toMatchObject({ made: ['new1'] });
  expect(screen.getByRole('status').textContent).toBe(
    'Updated the chord blocks. Undo takes it back.',
  );
});

test('Make blocks writes the progression in one edit step', async () => {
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

  pick('Key', 'D minor');

  expect(record.applied).toHaveLength(1);
  expect(record.applied[0]?.label).toBe('chord-builder.steps.changeKey');
  expect(record.applied[0]?.changes).toEqual([
    { kind: 'setSlot', id: 'k1', slot: 'key', before: 'G', after: 'D' },
    { kind: 'setSlot', id: 'k1', slot: 'mode', before: 'major', after: 'minor' },
  ]);
});

test('a new key and its set-key block are kept in one edit step, so one undo takes back both', async () => {
  const record = await showChordBuilder({ setup: [SET_KEY_G] });

  pick('Key', 'D minor');

  expect(record.keptWith.map((step) => step?.label)).toEqual(['chord-builder.steps.changeKey']);
});

test('with no set-key inside the tool block, picking a key changes only the tool', async () => {
  const record = await showChordBuilder();

  pick('Key', 'D minor');

  expect(record.applied).toEqual([]);
  expect(record.keptWork.at(-1)).toMatchObject({ tonic: 'D', mode: 'minor' });
});

test('the key list offers C flat major', async () => {
  await showChordBuilder();

  fireEvent.click(screen.getByRole('button', { name: /^Key/ }));

  expect(screen.getByRole('option', { name: 'C♭ major' })).toBeDefined();
});

test('a set-key block in dorian opens the tool in that dorian key, with its chords', async () => {
  const setKeyDorian = {
    id: 'k1',
    block: { name: 'music.set-key', slots: { key: 'D', mode: 'dorian' } },
  };

  await showChordBuilder({ setup: [setKeyDorian] });

  expect(screen.getByRole('button', { name: 'Key D dorian' })).toBeDefined();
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

  pick('Famous progressions', 'Pop (I–V–vi–IV)');

  expect(beat(1, 2, 'V')).toBeDefined();
  expect(beat(1, 4, 'IV')).toBeDefined();
  expect(record.keptWork.at(-1)).toMatchObject({ beats: ['I', 'V', 'vi', 'IV'] });
});

test('Play is the first and only main action, and turns into Stop while it plays', async () => {
  await showChordBuilder({ bars: 1 });
  fireEvent.click(beat(1, 1, 'empty'));
  vi.useFakeTimers();

  const main = screen.getByRole('button', { name: 'Play' });
  fireEvent.click(main);
  act(() => {
    vi.advanceTimersByTime(1);
  });

  expect([...document.querySelectorAll('.rbs-tool-main')]).toEqual([main]);
  expect(main.textContent).toBe('Stop');
  expect(screen.getByRole('status').textContent).toBe('Playing bar 1, beat 1');
});

test('the status line says the key and how many beats hold a chord', async () => {
  await showChordBuilder({ bars: 2 });

  fireEvent.click(beat(1, 3, 'empty'));

  expect(screen.getByRole('status').textContent).toBe('C major: 1 of 8 beats hold a chord');
});

test('Clear is in the more menu and empties every beat', async () => {
  await showChordBuilder({ bars: 1 });
  fireEvent.click(beat(1, 2, 'empty'));

  fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Clear' }));

  expect(beat(1, 2, 'empty').textContent).toBe('');
});

test('the picked chord is the pressed chip', async () => {
  await showChordBuilder();

  pickChord('IV');

  const chips = within(screen.getByRole('group', { name: 'Chord to place' })).getAllByRole(
    'button',
  );
  expect(
    chips
      .filter((chip) => chip.getAttribute('aria-pressed') === 'true')
      .map((chip) => chip.textContent),
  ).toEqual(['IV']);
});

test('the grid is one Tab stop: the arrow keys move between beats, and fewer beats keep it reachable', async () => {
  await showChordBuilder({ bars: 2 });
  const tabStops = () =>
    within(screen.getByRole('table', { name: 'Chord progression' }))
      .getAllByRole('button')
      .filter((button) => button.tabIndex === 0);
  expect(tabStops()).toEqual([beat(1, 1, 'empty')]);

  beat(1, 1, 'empty').focus();
  fireEvent.keyDown(beat(1, 1, 'empty'), { key: 'ArrowDown' });
  fireEvent.keyDown(beat(2, 1, 'empty'), { key: 'End' });

  expect(document.activeElement).toBe(beat(2, 4, 'empty'));
  expect(tabStops()).toEqual([beat(2, 4, 'empty')]);
  pickBeats('2');
  expect(tabStops()).toEqual([beat(2, 2, 'empty')]);
});
