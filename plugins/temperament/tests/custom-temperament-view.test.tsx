// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { showTemperament } from './show-temperament';
import { JUST_FROM_G3, pick } from './temperament-picks';

afterEach(cleanup);

// The less used actions are in the ⋯ menu.
function chooseFromMore(name: string): void {
  fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
  fireEvent.click(screen.getByRole('menuitem', { name }));
}

function type(label: string, text: string): void {
  const box = screen.getByRole('textbox', { name: label });
  fireEvent.change(box, { target: { value: text } });
  fireEvent.blur(box);
}

test('Edit as custom copies the shown temperament into the custom one, in one edit step', async () => {
  const record = await showTemperament(JUST_FROM_G3);

  chooseFromMore('Edit as custom');

  expect(record.applied).toHaveLength(1);
  expect(record.applied[0]?.label).toBe('temperament.steps.copyToCustom');
  expect(record.custom).toEqual('1/1 16/15 9/8 6/5 5/4 4/3 45/32 3/2 8/5 5/3 9/5 15/8'.split(' '));
  expect(screen.getByRole('button', { name: 'Temperament custom' })).toBeDefined();
});

test('typing a ratio changes that step of the custom temperament, in one edit step', async () => {
  const record = await showTemperament();
  pick('Temperament', 'custom');

  type('Ratio of step 2', '6/5');

  expect(record.applied).toHaveLength(1);
  expect(record.custom).toEqual(['1/1', '9/8', '6/5']);
  expect(screen.getByRole('textbox', { name: 'Ratio of step 2' })).toHaveProperty('value', '6/5');
});

test('typing cents changes the step to the ratio of those cents', async () => {
  const record = await showTemperament();
  pick('Temperament', 'custom');

  const box = screen.getByRole('spinbutton', { name: 'Cents of step 2' });
  fireEvent.change(box, { target: { value: '700' } });
  fireEvent.blur(box);

  expect(record.custom).toEqual(['1/1', '9/8', String(Number((2 ** (7 / 12)).toFixed(6)))]);
});

test('a ratio lower than the step before is refused: no edit step, and the tool says why', async () => {
  const record = await showTemperament();
  pick('Temperament', 'custom');

  type('Ratio of step 2', '1/1');

  expect(record.applied).toEqual([]);
  expect(screen.getByRole('alert').textContent).toMatch(/higher than the one before/);
  expect(screen.getByRole('textbox', { name: 'Ratio of step 2' })).toHaveProperty('value', '5/4');
});

test('text that is not a ratio is refused, and the tool says what to type', async () => {
  const record = await showTemperament();
  pick('Temperament', 'custom');

  type('Ratio of step 2', 'abc');

  expect(record.applied).toEqual([]);
  expect(screen.getByRole('alert').textContent).toBe('Type a ratio, like 3/2 or 1.5.');
  expect(screen.getByRole('textbox', { name: 'Ratio of step 2' })).toHaveProperty('value', '5/4');
});

test("the base pitch step, 1/1, can't be changed", async () => {
  await showTemperament();
  pick('Temperament', 'custom');

  expect(screen.getByRole('textbox', { name: 'Ratio of step 0' })).toHaveProperty('disabled', true);
});

test('Add step puts a step halfway, in cents, after the picked one, in one edit step', async () => {
  const record = await showTemperament(undefined, ['1/1', '1.5']);
  pick('Temperament', 'custom');
  fireEvent.click(screen.getByRole('button', { name: 'Play step 0' }));

  fireEvent.click(screen.getByRole('button', { name: 'Add step' }));

  expect(record.applied).toHaveLength(1);
  const halfway = 2 ** (Math.log2(1.5) / 2);
  expect(record.custom).toEqual(['1/1', String(Number(halfway.toFixed(6))), '1.5']);
});

test('Remove step takes the picked step out, in one edit step', async () => {
  const record = await showTemperament();
  pick('Temperament', 'custom');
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
  pick('Temperament', 'custom');
  type('Ratio of step 2', '6/5');
  await hearProjectChange();

  record.custom = ['1/1', '9/8', '5/4'];
  record.tellProjectChanged();
  await hearProjectChange();

  expect(screen.getByRole('textbox', { name: 'Ratio of step 2' })).toHaveProperty('value', '5/4');
});

test('Make blocks keeps a custom temperament as set-temperament custom', async () => {
  const record = await showTemperament();
  pick('Temperament', 'custom');

  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));

  expect(record.written[0]?.[0]?.slots).toMatchObject({ temperament: 'custom' });
});

test('equal division makes the custom temperament equal steps between two steps, in one edit step', async () => {
  const record = await showTemperament(undefined, ['1/1', '9/8', '3/2']);
  pick('Temperament', 'custom');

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
  pick('Temperament', 'custom');
  fireEvent.click(screen.getByRole('button', { name: 'Play step 1' }));

  fireEvent.click(screen.getByRole('button', { name: 'Add step' }));

  expect(record.custom).toEqual(['1/1', '2/1', String(Number(Math.sqrt(6).toFixed(6)))]);
});

test('Edit as custom from a 2/1 temperament sets the custom octave back to 2/1', async () => {
  const record = await showTemperament(JUST_FROM_G3, ['1/1', '5/2'], '3/1');

  chooseFromMore('Edit as custom');

  expect(record.octave).toBe('2/1');
  expect(record.applied).toHaveLength(1);
});

test('Octave ratio stretches the custom steps to a new octave, in one edit step', async () => {
  const record = await showTemperament(undefined, ['1/1', '9/8', '5/4']);
  pick('Temperament', 'custom');

  fireEvent.change(screen.getByRole('textbox', { name: 'Octave ratio' }), {
    target: { value: '3/1' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Change octave' }));

  expect(record.applied.map((step) => step.label)).toEqual(['temperament.steps.changeOctave']);
  expect(record.octave).toBe('3/1');
  const stretched = [9 / 8, 5 / 4].map((ratio) =>
    String(Number((3 ** Math.log2(ratio)).toFixed(6))),
  );
  expect(record.custom).toEqual(['1/1', ...stretched]);
  expect(screen.getByRole('textbox', { name: 'Octave ratio' })).toHaveProperty('value', '3/1');
});

test('Octave ratio only takes a ratio above 1/1, and only for the custom temperament', async () => {
  await showTemperament();
  expect(screen.queryByRole('textbox', { name: 'Octave ratio' })).toBeNull();
  pick('Temperament', 'custom');

  fireEvent.change(screen.getByRole('textbox', { name: 'Octave ratio' }), {
    target: { value: '1/2' },
  });

  expect(screen.getByRole('button', { name: 'Change octave' })).toHaveProperty('disabled', true);
});

test('Edit as custom is off while the custom temperament is shown', async () => {
  await showTemperament();
  pick('Temperament', 'custom');

  fireEvent.click(screen.getByRole('button', { name: 'More actions' }));

  expect(screen.getByRole('menuitem', { name: 'Edit as custom' })).toHaveProperty('disabled', true);
});

test('Ratio repeated stacks a ratio into the custom temperament, in one edit step', async () => {
  const record = await showTemperament();
  pick('Temperament', 'custom');
  fireEvent.change(screen.getByRole('textbox', { name: 'Ratio' }), { target: { value: '3/2' } });
  fireEvent.change(screen.getByRole('spinbutton', { name: 'Times' }), { target: { value: '2' } });

  fireEvent.click(screen.getByRole('button', { name: 'Repeat' }));

  expect(record.applied.map((step) => step.label)).toEqual(['temperament.steps.stackRatio']);
  expect(record.custom).toEqual(['1/1', '9/8', '5/4', '3/2']);
});

test('the arrow keys move a custom step on the circle by a cent, or ten with Shift', async () => {
  const record = await showTemperament();
  pick('Temperament', 'custom');
  const step = screen.getByRole('slider', { name: 'Cents of step 2 on the circle' });

  fireEvent.keyDown(step, { key: 'ArrowUp', shiftKey: true });

  const moved = 1200 * Math.log2(Number(record.custom[2]));
  expect(moved).toBeCloseTo(1200 * Math.log2(5 / 4) + 10, 3);
});

test("only the custom temperament's steps move on the circle", async () => {
  await showTemperament();

  expect(screen.queryAllByRole('slider')).toEqual([]);
});
