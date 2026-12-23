// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { showTemperament, showWithNamed } from './show-temperament';
import { pick } from './temperament-picks';

afterEach(cleanup);

const C4_HZ = 440 * 2 ** (-9 / 12);

async function showWithPreview() {
  const record = await showTemperament(undefined, ['1/1', '9/8', '5/4']);
  pick('Temperament', 'custom');
  fireEvent.click(screen.getByRole('checkbox', { name: 'Hear changes before applying' }));
  return record;
}

function typeRatio(step: number, text: string): void {
  const box = screen.getByRole('textbox', { name: `Ratio of step ${String(step)}` });
  fireEvent.change(box, { target: { value: text } });
  fireEvent.blur(box);
}

test('with the preview on, a change is shown and played but not applied', async () => {
  const record = await showWithPreview();

  typeRatio(2, '4/3');
  fireEvent.click(screen.getByRole('button', { name: 'Play step 2' }));

  expect(record.applied).toEqual([]);
  expect(screen.getByRole('textbox', { name: 'Ratio of step 2' })).toHaveProperty('value', '4/3');
  expect(screen.getByText('Not applied yet')).toBeDefined();
  expect(record.played.at(-1)?.hz).toBeCloseTo((C4_HZ * 4) / 3);
});

test('Apply puts every held change into the project as one edit step', async () => {
  const record = await showWithPreview();
  typeRatio(2, '4/3');
  fireEvent.click(screen.getByRole('button', { name: 'Add step' }));

  fireEvent.click(screen.getByRole('button', { name: 'Apply' }));

  expect(record.applied.map((step) => step.label)).toEqual(['temperament.steps.applyPreview']);
  expect(record.custom).toHaveLength(4);
  expect(record.custom[2]).toBe('4/3');
  expect(screen.queryByText('Not applied yet')).toBeNull();
});

test('Cancel drops the held changes, and the saved steps show again', async () => {
  const record = await showWithPreview();
  typeRatio(2, '4/3');

  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

  expect(record.applied).toEqual([]);
  expect(screen.getByRole('textbox', { name: 'Ratio of step 2' })).toHaveProperty('value', '5/4');
});

test('picking another temperament drops the held changes', async () => {
  const record = await showWithPreview();
  typeRatio(2, '4/3');

  pick('Temperament', 'just intonation');
  pick('Temperament', 'custom');

  expect(record.applied).toEqual([]);
  expect(screen.getByRole('textbox', { name: 'Ratio of step 2' })).toHaveProperty('value', '5/4');
});

test('a held change that breaks the rules is refused, as a saved one is', async () => {
  await showWithPreview();

  typeRatio(2, '1/1');

  expect(screen.getByRole('alert').textContent).toMatch(/higher than the one before/);
  expect(screen.queryByText('Not applied yet')).toBeNull();
});

test('Apply on a named temperament changes that one', async () => {
  const tritave = { name: 'tritave', ratios: ['1/1', '3/2', '2/1'], octave: '3/1' };
  const record = await showWithNamed([tritave]);
  pick('Temperament', 'tritave');
  fireEvent.click(screen.getByRole('checkbox', { name: 'Hear changes before applying' }));
  typeRatio(1, '5/3');

  fireEvent.click(screen.getByRole('button', { name: 'Apply' }));

  expect(record.applied).toHaveLength(1);
  expect(record.named[0]?.ratios).toEqual(['1/1', '5/3', '2/1']);
});

test('while changes are held, Make blocks waits for Apply or Cancel', async () => {
  await showWithPreview();
  typeRatio(2, '4/3');
  expect(screen.getByRole('button', { name: 'Make blocks' })).toHaveProperty('disabled', true);

  fireEvent.click(screen.getByRole('button', { name: 'Apply' }));

  expect(screen.getByRole('button', { name: 'Make blocks' })).toHaveProperty('disabled', false);
});
