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

test.each([
  [4, '4'],
  [null, ''],
])('the number pad of a slot holding %s starts with "%s" in its box', (value, shown) => {
  renderPicker(NumberPad, { value });
  expect(screen.getByRole('textbox', { name: 'Type a value' })).toHaveProperty('value', shown);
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

test.each([
  ['0', { min: 1 }, 'Pick 1 or more.'],
  ['0', { more: 0 }, 'Pick a number more than 0.'],
  ['11', { max: 10 }, 'Pick 10 or less.'],
  ['2.5', { whole: true }, 'Pick a whole number.'],
  ['3', { allowed: [1, 2, 4] }, 'Pick one of these: 1, 2, 4.'],
])('%s breaks the rule %o, so it is not committed and the pad says why', (typed, rules, why) => {
  const calls = renderPicker(NumberPad, { value: 4, rules });
  typeAndPressEnter(typed);
  expect(shownProblem().textContent).toBe(why);
  expect(calls.commits).toEqual([]);
});

test('a number too long to hold is refused, and a long one reads back as it is shown', () => {
  const calls = renderPicker(NumberPad, { value: 1e25 });
  fireEvent.submit(screen.getByRole('textbox', { name: 'Type a value' }));
  expect(calls.commits).toEqual([1e25]);

  typeAndPressEnter('9'.repeat(400));
  expect(shownProblem().textContent).toBe("That can't be read, so the last good value stays.");
  expect(calls.commits).toEqual([1e25]);
});
