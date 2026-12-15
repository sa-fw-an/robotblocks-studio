// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { FoundBlock } from '../../tools/services';
import { G_MAJOR_KEY } from './pitches-stand-in';
import { JUST_C4_HZ, showTemperament } from './show-temperament';

afterEach(cleanup);

const JUST_FROM_G3: FoundBlock[] = [
  {
    id: 'b2',
    block: {
      name: 'music.set-temperament',
      slots: { temperament: 'just', base: { name: 'sol', octave: 3 } },
    },
  },
];

test('a set-temperament block inside the tool block picks the temperament and base pitch', async () => {
  await showTemperament(JUST_FROM_G3);

  expect(screen.getByRole<HTMLSelectElement>('combobox', { name: 'Temperament' }).value).toBe(
    'just',
  );
  expect(screen.getByRole<HTMLSelectElement>('combobox', { name: 'Base pitch' }).value).toBe('G');
  expect(screen.getAllByRole('row')).toHaveLength(13);
});

test('choosing another temperament shows its steps', async () => {
  await showTemperament();

  fireEvent.change(screen.getByRole('combobox', { name: 'Temperament' }), {
    target: { value: 'equal-5' },
  });

  expect(screen.getAllByRole('button', { name: /^Play step/ })).toHaveLength(5);
});

test('pressing a step plays it at its hertz from the base pitch', async () => {
  const record = await showTemperament();

  fireEvent.click(screen.getByRole('button', { name: 'Play step 9' }));

  expect(record.played.at(-1)?.hz).toBeCloseTo(440);
});

test('in just intonation a step plays at the hertz music gives the base pitch: C4 is 264', async () => {
  const record = await showTemperament();
  fireEvent.change(screen.getByRole('combobox', { name: 'Temperament' }), {
    target: { value: 'just' },
  });

  fireEvent.click(screen.getByRole('button', { name: 'Play step 7' }));

  expect(record.played.at(-1)?.hz).toBeCloseTo((JUST_C4_HZ * 3) / 2);
});

test('Stop still stops Play all while it plays the octave', async () => {
  vi.useFakeTimers();
  const record = await showTemperament();
  fireEvent.click(screen.getByRole('button', { name: 'Play all' }));
  // Equal temperament's 12 steps, 0.3 s each, reach the octave.
  act(() => {
    vi.advanceTimersByTime(12 * 300);
  });

  fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
  const playedAtStop = record.played.length;
  act(() => {
    vi.advanceTimersByTime(1000);
  });

  expect(record.played).toHaveLength(playedAtStop);
  vi.useRealTimers();
});

test('"Every tool that writes blocks undoes in one step": Make blocks writes one set-temperament in one edit step', async () => {
  const record = await showTemperament(JUST_FROM_G3);

  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));

  expect(record.applied).toHaveLength(1);
  expect(record.written).toEqual([
    [
      {
        name: 'music.set-temperament',
        slots: { temperament: 'just', base: { name: 'G', octave: 3 } },
      },
    ],
  ]);
});

// The base pitch list's words for each of its 12 pitches, in order from C.
function baseWords(): string[] {
  const list = screen.getByRole('combobox', { name: 'Base pitch' });
  return [...list.querySelectorAll('option')].map((option) => option.textContent);
}

// The words in the last column of each step's row: its nearest equal semitone and how far off it is.
function nearestWords(): string[] {
  const cells = screen.getAllByRole('row').map((row) => row.querySelector('td:last-child'));
  return cells.flatMap((cell) => (cell === null ? [] : [cell.textContent]));
}

test('in F major the base pitch list names the black key below B ti flat, and Make blocks writes B flat', async () => {
  const record = await showTemperament();

  fireEvent.change(screen.getByRole('combobox', { name: 'Base pitch' }), {
    target: { value: 'A#' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));

  expect(baseWords()[10]).toBe('ti♭ 4');
  expect(record.written[0]?.[0]?.slots?.base).toEqual({ name: 'Bb', octave: 4 });
});

test('in F major the table names the nearest equal semitone of step 10 from C ti flat', async () => {
  await showTemperament();

  expect(nearestWords()[10]).toMatch(/^ti♭ 4 /);
});

test('in G major the base pitch list and the table still name the black key above F fa sharp', async () => {
  await showTemperament([], undefined, undefined, G_MAJOR_KEY);

  expect(baseWords()[6]).toBe('fa♯ 4');
  expect(nearestWords()[6]).toMatch(/^fa♯ 4 /);
});

function choose(name: string): void {
  fireEvent.change(screen.getByRole('combobox', { name: 'Temperament' }), {
    target: { value: name },
  });
}

function type(label: string, text: string): void {
  const box = screen.getByRole('textbox', { name: label });
  fireEvent.change(box, { target: { value: text } });
  fireEvent.blur(box);
}

test('the 1/3 comma meantone shows the 19 steps music gives for it', async () => {
  await showTemperament();

  choose('meantone-third');

  expect(screen.getAllByRole('button', { name: /^Play step/ })).toHaveLength(19);
});

test('both the 1/3 and 1/4 comma meantones are in the temperament list, with custom', async () => {
  await showTemperament();
  const names = screen.getAllByRole<HTMLOptionElement>('option').map((option) => option.value);

  expect(names).toEqual(expect.arrayContaining(['meantone-third', 'meantone-quarter', 'custom']));
});

test('Edit as custom copies the shown temperament into the custom one, in one edit step', async () => {
  const record = await showTemperament(JUST_FROM_G3);

  fireEvent.click(screen.getByRole('button', { name: 'Edit as custom' }));

  expect(record.applied).toHaveLength(1);
  expect(record.applied[0]?.label).toBe('temperament.steps.copyToCustom');
  expect(record.custom).toEqual('1/1 16/15 9/8 6/5 5/4 4/3 45/32 3/2 8/5 5/3 9/5 15/8'.split(' '));
  expect(screen.getByRole<HTMLSelectElement>('combobox', { name: 'Temperament' }).value).toBe(
    'custom',
  );
});

test('typing a ratio changes that step of the custom temperament, in one edit step', async () => {
  const record = await showTemperament();
  choose('custom');

  type('Ratio of step 2', '6/5');

  expect(record.applied).toHaveLength(1);
  expect(record.custom).toEqual(['1/1', '9/8', '6/5']);
  expect(screen.getByRole('textbox', { name: 'Ratio of step 2' })).toHaveProperty('value', '6/5');
});

test('typing cents changes the step to the ratio of those cents', async () => {
  const record = await showTemperament();
  choose('custom');

  const box = screen.getByRole('spinbutton', { name: 'Cents of step 2' });
  fireEvent.change(box, { target: { value: '700' } });
  fireEvent.blur(box);

  expect(record.custom).toEqual(['1/1', '9/8', String(Number((2 ** (7 / 12)).toFixed(6)))]);
});

test('a ratio lower than the step before is refused: no edit step, and the tool says why', async () => {
  const record = await showTemperament();
  choose('custom');

  type('Ratio of step 2', '1/1');

  expect(record.applied).toEqual([]);
  expect(screen.getByRole('alert').textContent).toMatch(/higher than the one before/);
  expect(screen.getByRole('textbox', { name: 'Ratio of step 2' })).toHaveProperty('value', '5/4');
});

test("the base pitch step, 1/1, can't be changed", async () => {
  await showTemperament();
  choose('custom');

  expect(screen.getByRole('textbox', { name: 'Ratio of step 0' })).toHaveProperty('disabled', true);
});

test('Add step puts a step halfway, in cents, after the picked one, in one edit step', async () => {
  const record = await showTemperament(undefined, ['1/1', '1.5']);
  choose('custom');
  fireEvent.click(screen.getByRole('button', { name: 'Play step 0' }));

  fireEvent.click(screen.getByRole('button', { name: 'Add step' }));

  expect(record.applied).toHaveLength(1);
  const halfway = 2 ** (Math.log2(1.5) / 2);
  expect(record.custom).toEqual(['1/1', String(Number(halfway.toFixed(6))), '1.5']);
});

test('Remove step takes the picked step out, in one edit step', async () => {
  const record = await showTemperament();
  choose('custom');
  fireEvent.click(screen.getByRole('button', { name: 'Play step 1' }));

  fireEvent.click(screen.getByRole('button', { name: 'Remove step' }));

  expect(record.applied).toHaveLength(1);
  expect(record.custom).toEqual(['1/1', '5/4']);
});

// Messages arrive just after the step that sent them, so the tool draws again a moment later.
async function hearProjectChange(): Promise<void> {
  await act(() => Promise.resolve());
}

test('an undo in the App shows the custom temperament as it was', async () => {
  const record = await showTemperament();
  choose('custom');
  type('Ratio of step 2', '6/5');
  await hearProjectChange();

  record.custom = ['1/1', '9/8', '5/4'];
  record.tellProjectChanged();
  await hearProjectChange();

  expect(screen.getByRole('textbox', { name: 'Ratio of step 2' })).toHaveProperty('value', '5/4');
});

test('Make blocks keeps a custom temperament as set-temperament custom', async () => {
  const record = await showTemperament();
  choose('custom');

  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));

  expect(record.written[0]?.[0]?.slots).toMatchObject({ temperament: 'custom' });
});

test('equal division makes the custom temperament equal steps between two steps, in one edit step', async () => {
  const record = await showTemperament(undefined, ['1/1', '9/8', '3/2']);
  choose('custom');

  fireEvent.change(screen.getByRole('spinbutton', { name: 'From step' }), {
    target: { value: '1' },
  });
  fireEvent.change(screen.getByRole('spinbutton', { name: 'to step' }), { target: { value: '2' } });
  fireEvent.change(screen.getByRole('spinbutton', { name: 'Divisions' }), {
    target: { value: '2' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Divide' }));

  expect(record.applied.map((step) => step.label)).toEqual(['temperament.steps.divideEqually']);
  expect(record.custom).toHaveLength(4);
  expect(record.custom.slice(0, 2)).toEqual(['1/1', '9/8']);
  expect(record.custom[3]).toBe('3/2');
});

test('with a custom octave of 3/1, Add step after the last step goes halfway to 3/1', async () => {
  const record = await showTemperament(undefined, ['1/1', '2/1'], '3/1');
  choose('custom');
  fireEvent.click(screen.getByRole('button', { name: 'Play step 1' }));

  fireEvent.click(screen.getByRole('button', { name: 'Add step' }));

  expect(record.custom).toEqual(['1/1', '2/1', String(Number(Math.sqrt(6).toFixed(6)))]);
});

test('Edit as custom from a 2/1 temperament sets the custom octave back to 2/1', async () => {
  const record = await showTemperament(JUST_FROM_G3, ['1/1', '5/2'], '3/1');

  fireEvent.click(screen.getByRole('button', { name: 'Edit as custom' }));

  expect(record.octave).toBe('2/1');
  expect(record.applied).toHaveLength(1);
});

test('Octave space stretches the custom steps to a new octave, in one edit step', async () => {
  const record = await showTemperament(undefined, ['1/1', '9/8', '5/4']);
  choose('custom');

  fireEvent.change(screen.getByRole('textbox', { name: 'Octave space' }), {
    target: { value: '3/1' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Change octave' }));

  expect(record.applied.map((step) => step.label)).toEqual(['temperament.steps.changeOctave']);
  expect(record.octave).toBe('3/1');
  const stretched = [9 / 8, 5 / 4].map((ratio) =>
    String(Number((3 ** Math.log2(ratio)).toFixed(6))),
  );
  expect(record.custom).toEqual(['1/1', ...stretched]);
  expect(screen.getByRole('textbox', { name: 'Octave space' })).toHaveProperty('value', '3/1');
});

test('Octave space only takes a ratio above 1/1, and only for the custom temperament', async () => {
  await showTemperament();
  expect(screen.queryByRole('textbox', { name: 'Octave space' })).toBeNull();
  choose('custom');

  fireEvent.change(screen.getByRole('textbox', { name: 'Octave space' }), {
    target: { value: '1/2' },
  });

  expect(screen.getByRole('button', { name: 'Change octave' })).toHaveProperty('disabled', true);
});
