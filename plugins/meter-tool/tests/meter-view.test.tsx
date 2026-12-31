// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { ProjectBlock } from '@rbs/plugin-api';
import type { FoundBlock } from '../../tools/services';
import { showMeter, showMeterIn } from './show-meter';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const THREE_FOUR: FoundBlock[] = [
  { id: 'b2', block: { name: 'music.set-meter', slots: { beats: 3, value: '1/4' } } },
];

function strongBeats(): string[] {
  const beats = screen.getAllByRole('button', { name: /^Beat / });
  return beats
    .filter((beat) => beat.getAttribute('aria-pressed') === 'true')
    .map((beat) => beat.querySelector('b')?.textContent ?? '');
}

test('a set-meter block inside the tool block gives the meter the tool starts with', async () => {
  await showMeter(THREE_FOUR);

  expect(screen.getAllByRole('button', { name: /^Beat / })).toHaveLength(3);
  expect(strongBeats()).toEqual(['1']);
});

const SIX_EIGHT = { beatsPerBar: 6, beatValue: { top: 1, bottom: 8 } };

test("with no set-meter, the tool starts from the project's Meter setting", async () => {
  const record = await showMeterIn({ meter: SIX_EIGHT });

  expect(strongBeats()).toEqual(['1', '4']);
  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));
  expect(record.written[0]?.[0]?.slots).toEqual({ beats: 6, value: '1/8' });
});

test('a meter kept in the project stays when the Meter setting changes', async () => {
  const record = await showMeterIn({});
  fireEvent.click(screen.getByRole('button', { name: 'Beat 2' }));
  cleanup();

  await showMeterIn({ meter: SIX_EIGHT, saved: record.kept.at(-1) });

  expect(strongBeats()).toEqual(['1', '2', '3']);
});

test('a 6/4 kept while its blocks began strong only on beat 1 stays as it was', async () => {
  const sixFour = { beats: 6, beatValue: { top: 1, bottom: 4 } };
  const saved = {
    meter: { ...sixFour, strongBeats: [1, 3, 5] },
    setup: { ...sixFour, strongBeats: [1] },
    made: [],
  };

  await showMeterIn({ setup: setMeter(6, '1/4'), saved });

  expect(strongBeats()).toEqual(['1', '3', '5']);
});

test('pressing a beat makes it strong and keeps it in the project', async () => {
  const record = await showMeter(THREE_FOUR);

  fireEvent.click(screen.getByRole('button', { name: 'Beat 2' }));

  expect(strongBeats()).toEqual(['1', '2']);
  cleanup();
  await showMeter(THREE_FOUR, 90, record.kept.at(-1));
  expect(strongBeats()).toEqual(['1', '2']);
  cleanup();
  await showMeter(setMeter(4, '1/4'), 90, record.kept.at(-1));
  expect(strongBeats()).toEqual(['1', '3']);
});

test('Play goes round the bar, high on strong beats and low on weak beats', async () => {
  vi.useFakeTimers();
  const record = await showMeter(THREE_FOUR);

  fireEvent.click(screen.getByRole('button', { name: 'Play' }));
  act(() => {
    vi.advanceTimersByTime(1400);
  });

  expect(record.played.map((note) => note.hz)).toEqual([880, 440, 440]);
});

test('Play follows the project tempo: at 180 a quarter-note beat lasts a third of a second', async () => {
  vi.useFakeTimers();
  const record = await showMeter(THREE_FOUR, 180);

  fireEvent.click(screen.getByRole('button', { name: 'Play' }));
  act(() => {
    vi.advanceTimersByTime(700);
  });

  expect(record.played.map((note) => note.hz)).toEqual([880, 440, 440]);
});

// Types the text a key at a time, then leaves the box.
function typeInto(box: HTMLElement, text: string): void {
  for (let length = 1; length <= text.length; length++) {
    fireEvent.change(box, { target: { value: text.slice(0, length) } });
  }
  fireEvent.blur(box);
}

test('Make blocks writes only the meter when there is no action for its strong beats, and shows it', async () => {
  const record = await showMeter(THREE_FOUR);
  typeInto(screen.getByRole('spinbutton', { name: 'Beats in a bar' }), '4');

  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));

  expect(record.applied).toHaveLength(1);
  expect(record.written[0]?.map((block) => block.slots)).toEqual([{ beats: 4, value: '1/4' }]);
  expect(record.shown).toEqual(['new1']);
});

function beatValueBox(part: 'top' | 'bottom'): HTMLElement {
  return screen.getByRole('spinbutton', { name: `Beat value, ${part} number` });
}

test('a set-meter of 2 beats of 3/8 shows 3 over 8, and Make blocks writes it back unchanged', async () => {
  const record = await showMeter([
    { id: 'b3', block: { name: 'music.set-meter', slots: { beats: 2, value: '3/8' } } },
  ]);

  expect(beatValueBox('top')).toHaveProperty('value', '3');
  expect(beatValueBox('bottom')).toHaveProperty('value', '8');
  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));
  expect(record.written[0]?.[0]?.slots).toEqual({ beats: 2, value: '3/8' });
});

test('typing 3 over 8 as the beat value writes a 3/8 beat', async () => {
  const record = await showMeter(THREE_FOUR);
  typeInto(beatValueBox('top'), '3');
  typeInto(beatValueBox('bottom'), '8');

  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));

  expect(record.written[0]?.[0]?.slots).toEqual({ beats: 3, value: '3/8' });
});

function setMeter(beats: number, value: string): FoundBlock[] {
  return [{ id: 'b4', block: { name: 'music.set-meter', slots: { beats, value } } }];
}

test('a meter of 1 beat plays its one strong beat again every beat', async () => {
  vi.useFakeTimers();
  const record = await showMeter(setMeter(1, '1/4'));

  fireEvent.click(screen.getByRole('button', { name: 'Play' }));
  act(() => {
    vi.advanceTimersByTime(1400);
  });

  expect(record.played.map((note) => note.hz)).toEqual([880, 880, 880]);
});

test('the bar goes round until Stop, past the beats booked at first', async () => {
  vi.useFakeTimers();
  const record = await showMeter(THREE_FOUR);

  fireEvent.click(screen.getByRole('button', { name: 'Play' }));
  act(() => {
    vi.advanceTimersByTime(60_000);
  });
  expect(record.played.slice(-4).map((note) => note.hz)).toEqual([880, 440, 440, 880]);
  expect(record.played).toHaveLength(91);

  fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
  act(() => {
    vi.advanceTimersByTime(60_000);
  });
  expect(record.played).toHaveLength(91);
});

test('9/16 plays a sixteenth-note beat every sixth of a second at 90, nine in 1.4 seconds', async () => {
  vi.useFakeTimers();
  const record = await showMeter(setMeter(9, '1/16'));

  fireEvent.click(screen.getByRole('button', { name: 'Play' }));
  act(() => {
    vi.advanceTimersByTime(1400);
  });

  expect(record.played).toHaveLength(9);
});

function onStrongBeat(id: string, beat: number): FoundBlock {
  return { id, block: { name: 'music.on-strong-beat', slots: { beat, action: 'action' } } };
}

test('5/8 as 2+3 comes back: its on-strong-beat blocks give strong beats 1 and 3, and Make blocks writes them again', async () => {
  const record = await showMeterIn({
    setup: [...setMeter(5, '1/8'), onStrongBeat('b5', 1), onStrongBeat('b6', 3)],
    blocks: { a1: { name: 'logic.action', slots: { name: 'action' } } },
  });

  expect(strongBeats()).toEqual(['1', '3']);
  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));
  expect(record.written[0]?.map((block) => block.slots)).toEqual([
    { beats: 5, value: '1/8' },
    { beat: 1, action: 'action' },
    { beat: 3, action: 'action' },
  ]);
});

test('an on-strong-beat block for a beat past the end of the bar is left out', async () => {
  await showMeter([...setMeter(3, '1/4'), onStrongBeat('b7', 2), onStrongBeat('b8', 9)]);

  expect(strongBeats()).toEqual(['2']);
});

test('each beat tile says whether it is strong or weak', async () => {
  await showMeter(THREE_FOUR);

  expect(screen.getByRole('button', { name: 'Beat 1' }).textContent).toBe('1strong');
  expect(screen.getByRole('button', { name: 'Beat 2' }).textContent).toBe('2weak');
});

test('picking the 3/8 chip makes the beat a dotted quarter and the sign 12 over 8', async () => {
  const record = await showMeter();

  fireEvent.click(screen.getByRole('button', { name: '3/8' }));
  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));

  expect(screen.getByRole('button', { name: '3/8' }).getAttribute('aria-pressed')).toBe('true');
  expect(record.written[0]?.[0]).toMatchObject({ slots: { beats: 4, value: '3/8' } });
});

test('the status line names the time signature and its strong beats', async () => {
  await showMeter(THREE_FOUR);

  expect(screen.getByRole('status').textContent).toBe('3/4: strong beats 1');
});

test("Reset in the ⋯ menu puts back the tool block's meter", async () => {
  await showMeter(THREE_FOUR);
  fireEvent.click(screen.getByRole('button', { name: 'Beat 2' }));

  fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
  fireEvent.click(screen.getByRole('menuitem', { name: "Reset to the tool block's meter" }));

  expect(strongBeats()).toEqual(['1']);
});

test('an on-strong-beat naming an action the project does not have is not written, so the blocks play', async () => {
  const record = await showMeter([...setMeter(3, '1/4'), onStrongBeat('b5', 1)]);

  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));

  expect(record.written[0]?.map((block) => block.name)).toEqual(['music.set-meter']);
});

// A program in 3/4 whose strong beat runs `clap`, with a note under it.
const WALTZ = {
  m1: { name: 'music.set-meter', slots: { beats: 3, value: '1/4' }, next: 'm2' },
  m2: { name: 'music.on-strong-beat', slots: { beat: 1, action: 'clap' }, next: 'm3' },
  m3: { name: 'music.note' },
};

test('with one set-meter in the program, the tool starts from it, and Update blocks writes over it', async () => {
  const record = await showMeterIn({ blocks: WALTZ, toUpdate: ['m1'] });
  expect(screen.getAllByRole('button', { name: /^Beat / })).toHaveLength(3);
  fireEvent.click(screen.getByRole('button', { name: 'Beat 3' }));

  fireEvent.click(screen.getByRole('button', { name: 'Update blocks' }));

  expect(record.writtenOver).toEqual([['m1', 'm2']]);
  expect(record.written[0]?.map((block) => block.slots)).toEqual([
    { beats: 3, value: '1/4' },
    { beat: 1, action: 'clap' },
    { beat: 3, action: 'clap' },
  ]);
  expect(screen.getByRole('status').textContent).toBe(
    'Updated the meter blocks. Undo takes it back.',
  );
});

test('a meter changed in the program’s blocks shows in the tool, open or opened again', async () => {
  const blocks: Record<string, ProjectBlock> = {
    m1: { name: 'music.set-meter', slots: { beats: 4, value: '1/4' } },
  };
  const setup = setMeter(4, '1/4');
  const record = await showMeterIn({ setup, blocks, toUpdate: ['m1'] });
  fireEvent.click(screen.getByRole('button', { name: 'Beat 2' }));

  blocks.m1 = { name: 'music.set-meter', slots: { beats: 5, value: '1/4' } };
  await act(async () => {
    record.tellProjectChanged();
    await Promise.resolve();
  });
  expect(screen.getAllByRole('button', { name: /^Beat / })).toHaveLength(5);
  cleanup();
  await showMeterIn({ setup, blocks, toUpdate: ['m1'], saved: record.kept.at(-1) });

  expect(screen.getAllByRole('button', { name: /^Beat / })).toHaveLength(5);
});

test('the strong beats stay after Make blocks, though the blocks have no action to run on them', async () => {
  const record = await showMeter(setMeter(4, '1/4'));
  fireEvent.click(screen.getByRole('button', { name: 'Beat 2' }));
  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));
  cleanup();

  const blocks = { new1: { name: 'music.set-meter', slots: { beats: 4, value: '1/4' } } };
  const saved = record.kept.at(-1);
  await showMeterIn({ setup: setMeter(4, '1/4'), blocks, toUpdate: ['new1'], saved });

  expect(strongBeats()).toEqual(['1', '2', '3']);
});

test('the ids of the blocks made are kept, so the next Make blocks can find them', async () => {
  const record = await showMeter();

  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));

  expect(record.kept.at(-1)).toMatchObject({ made: ['new1'] });
});

test('the beats box can be emptied to type a new number, and left empty shows the old one', async () => {
  await showMeter(THREE_FOUR);
  const box = screen.getByRole<HTMLInputElement>('spinbutton', { name: 'Beats in a bar' });

  fireEvent.change(box, { target: { value: '' } });
  expect(box.value).toBe('');
  fireEvent.blur(box);

  expect(box.value).toBe('3');
});

test('typing 12 beats is kept once, and 3.5 beats keeps the old number', async () => {
  const record = await showMeter(THREE_FOUR);
  const box = screen.getByRole<HTMLInputElement>('spinbutton', { name: 'Beats in a bar' });
  const keptBefore = record.kept.length;

  typeInto(box, '12');
  expect(record.kept).toHaveLength(keptBefore + 1);
  typeInto(box, '3.5');

  expect(record.kept).toHaveLength(keptBefore + 1);
  expect(box.value).toBe('12');
});
