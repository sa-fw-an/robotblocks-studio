// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { NumberPad } from '../src/pickers/number-pad';
import { renderPicker, shownProblem, typeAndPressEnter } from './picker-setup';

afterEach(cleanup);

test('the number pad commits a typed number when Enter is pressed', () => {
  const calls = renderPicker(NumberPad, { value: 4 });
  typeAndPressEnter('12.5');
  expect(calls.commits).toEqual([12.5]);
});

test('the number pad reads a decimal comma, as many phones give no point', () => {
  const calls = renderPicker(NumberPad, { value: 4 });
  typeAndPressEnter('2,5');
  expect(calls.commits).toEqual([2.5]);
});

test('the number pad starts with the slot value in its box', () => {
  renderPicker(NumberPad, { value: 4 });
  expect(screen.getByRole('textbox', { name: 'Type a value' })).toHaveProperty('value', '4');
});

test('the number pad of an empty slot starts with an empty box', () => {
  renderPicker(NumberPad, { value: null });
  expect(screen.getByRole('textbox', { name: 'Type a value' })).toHaveProperty('value', '');
});

test('tapping 8 then 5 on the number pad gives 85, not the old value with 85 after it', () => {
  const calls = renderPicker(NumberPad, { value: 4 });
  fireEvent.click(screen.getByRole('button', { name: '8' }));
  fireEvent.click(screen.getByRole('button', { name: '5' }));
  fireEvent.click(screen.getByRole('button', { name: 'OK' }));
  expect(calls.commits).toEqual([85]);
});

test('the minus key and the delete key change the typed number', () => {
  const calls = renderPicker(NumberPad, { value: 40 });
  fireEvent.click(screen.getByRole('button', { name: 'Delete the last digit' }));
  fireEvent.click(screen.getByRole('button', { name: 'Change plus or minus' }));
  fireEvent.click(screen.getByRole('button', { name: 'OK' }));
  expect(calls.commits).toEqual([-4]);
});

test('each good value is previewed as it is typed, and nothing is committed yet', () => {
  const calls = renderPicker(NumberPad, { value: 4 });
  fireEvent.click(screen.getByRole('button', { name: '7' }));
  expect(calls.previews).toEqual([7]);
  expect(calls.commits).toEqual([]);
});

test('a quick pick previews its value', () => {
  const calls = renderPicker(NumberPad, { value: 4, quickPicks: [2, 8, 16] });
  fireEvent.click(screen.getByRole('button', { name: '16' }));
  expect(calls.previews).toEqual([16]);
});

test('text that is not a number shows why and keeps the last good value', () => {
  const calls = renderPicker(NumberPad, { value: 4 });
  typeAndPressEnter('four');
  expect(shownProblem().textContent).toBe("That can't be read, so the last good value stays.");
  expect(calls.previews).toEqual([]);
  expect(calls.commits).toEqual([]);
});

test('a number below the min shows a friendly message and is not committed', () => {
  const calls = renderPicker(NumberPad, { value: 4, rules: { min: 1 } });
  typeAndPressEnter('0');
  expect(shownProblem().textContent).toBe('Pick 1 or more.');
  expect(calls.commits).toEqual([]);
});

test('a number that is not more than the limit is refused', () => {
  renderPicker(NumberPad, { value: 4, rules: { more: 0 } });
  typeAndPressEnter('0');
  expect(shownProblem().textContent).toBe('Pick a number more than 0.');
});

test('a number above the max is refused', () => {
  renderPicker(NumberPad, { value: 4, rules: { max: 10 } });
  typeAndPressEnter('11');
  expect(shownProblem().textContent).toBe('Pick 10 or less.');
});

test('a slot for whole numbers refuses 2.5', () => {
  renderPicker(NumberPad, { value: 4, rules: { whole: true } });
  typeAndPressEnter('2.5');
  expect(shownProblem().textContent).toBe('Pick a whole number.');
});

test('a slot with allowed values refuses any other value and lists the allowed ones', () => {
  renderPicker(NumberPad, { value: 4, rules: { allowed: [1, 2, 4] } });
  typeAndPressEnter('3');
  expect(shownProblem().textContent).toBe('Pick one of these: 1, 2, 4.');
});

test('the problem is joined to the box, so screen readers hear it', () => {
  renderPicker(NumberPad, { value: 4, rules: { min: 1 } });
  typeAndPressEnter('0');
  const box = screen.getByRole('textbox', { name: 'Type a value' });
  expect(box.getAttribute('aria-describedby')).toBe(screen.getByText('Pick 1 or more.').id);
});

test('a number too long to hold is refused, and a long one reads back as it is shown', () => {
  const calls = renderPicker(NumberPad, { value: 1e25 });
  fireEvent.submit(screen.getByRole('textbox', { name: 'Type a value' }));
  expect(calls.commits).toEqual([1e25]);

  typeAndPressEnter('9'.repeat(400));
  expect(shownProblem().textContent).toBe("That can't be read, so the last good value stays.");
  expect(calls.commits).toEqual([1e25]);
});
