// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import type { FoundBlock } from '../../tools/services';
import { showTemperament } from './show-temperament';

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
