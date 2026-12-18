// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { showTemperament, showWithNamed } from './show-temperament';
import { JUST_FROM_G3, pick } from './temperament-picks';

afterEach(cleanup);

const TRITAVE = { name: 'tritave', ratios: ['1/1', '3/2', '2/1'], octave: '3/1' };

function chooseFromMore(name: string): void {
  fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
  fireEvent.click(screen.getByRole('menuitem', { name }));
}

function answerName(name: string, confirm: string): void {
  fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), { target: { value: name } });
  fireEvent.click(screen.getByRole('button', { name: confirm }));
}

test('a named temperament is in the list, and picking it shows its steps to change', async () => {
  await showWithNamed([TRITAVE]);

  pick('Temperament', 'tritave');

  expect(screen.getByRole('heading', { name: 'Change tritave' })).toBeDefined();
  expect(screen.getByRole('textbox', { name: 'Ratio of step 2' })).toHaveProperty('value', '2/1');
  expect(screen.getByRole('status').textContent).toMatch(/^tritave: 3 steps/);
});

test('New temperament makes a named one from the temperament shown, in one edit step', async () => {
  const record = await showTemperament(JUST_FROM_G3);

  chooseFromMore('New temperament…');
  answerName(' my just ', 'Make');

  expect(record.applied.map((step) => step.label)).toEqual(['temperament.steps.newTemperament']);
  expect(record.named[0]?.name).toBe('my just');
  expect(record.named[0]?.ratios).toHaveLength(12);
  expect(screen.getByRole('heading', { name: 'Change my just' })).toBeDefined();
});

test('a taken name is refused: no edit step, and the dialog says why', async () => {
  const record = await showWithNamed([TRITAVE]);

  chooseFromMore('New temperament…');
  answerName('tritave', 'Make');

  expect(record.applied).toEqual([]);
  expect(screen.getByText(/name can’t be used/)).toBeDefined();
});

test('Rename gives the named temperament shown a new name, in one edit step', async () => {
  const record = await showWithNamed([TRITAVE]);
  pick('Temperament', 'tritave');

  chooseFromMore('Rename…');
  answerName('three', 'Rename');

  expect(record.applied).toHaveLength(1);
  expect(record.named.map(({ name }) => name)).toEqual(['three']);
  expect(screen.getByRole('heading', { name: 'Change three' })).toBeDefined();
});

test('Rename is off unless a named temperament is shown', async () => {
  await showWithNamed([TRITAVE]);
  pick('Temperament', 'custom');

  fireEvent.click(screen.getByRole('button', { name: 'More actions' }));

  expect(screen.getByRole('menuitem', { name: 'Rename…' })).toHaveProperty('disabled', true);
});

test('changing a step of a named temperament changes it, not the custom one', async () => {
  const record = await showWithNamed([TRITAVE]);
  pick('Temperament', 'tritave');

  const box = screen.getByRole('textbox', { name: 'Ratio of step 1' });
  fireEvent.change(box, { target: { value: '5/3' } });
  fireEvent.blur(box);

  expect(record.named[0]?.ratios).toEqual(['1/1', '5/3', '2/1']);
  expect(record.custom).toEqual(['1/1', '9/8', '5/4']);
});

test('Make blocks names a named temperament with a text block plugged into set-temperament', async () => {
  const record = await showWithNamed([TRITAVE]);
  pick('Temperament', 'tritave');

  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));

  expect(record.written[0]?.[0]).toMatchObject({
    name: 'music.set-temperament',
    plugged: { temperament: { name: 'logic.text', slots: { value: 'tritave' } } },
  });
});

test('a set-temperament block with a plugged text block opens on that named temperament', async () => {
  const plugged = { name: 'logic.text', slots: { value: 'tritave' } };
  const setup = [
    { id: 'b2', block: { name: 'music.set-temperament', slots: { temperament: { block: 'b3' } } } },
  ];

  await showWithNamed([TRITAVE], setup, { b3: plugged });

  expect(screen.getByRole('heading', { name: 'Change tritave' })).toBeDefined();
});
