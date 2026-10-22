// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { FractionWheel } from '../src/pickers/fraction-wheel';
import { renderPicker, shownProblem } from './picker-setup';

afterEach(cleanup);

const QUICK_PICKS = ['1/2', '1/4', '1/8'];

function typeAndPressOk(text: string): void {
  fireEvent.change(screen.getByRole('textbox', { name: 'Type a value' }), {
    target: { value: text },
  });
  fireEvent.click(screen.getByRole('button', { name: 'OK' }));
}

test('every wedge of the fraction wheel has a name for screen readers', () => {
  renderPicker(FractionWheel, { value: '1/4', quickPicks: QUICK_PICKS });
  const wedges = screen.getAllByRole('radio');
  expect(wedges.map((wedge) => wedge.getAttribute('aria-label'))).toEqual(QUICK_PICKS);
});

test('the wedge with the slot value is shown as picked', () => {
  renderPicker(FractionWheel, { value: '1/4', quickPicks: QUICK_PICKS });
  expect(screen.getByRole('radio', { name: '1/4' }).getAttribute('aria-checked')).toBe('true');
});

test('tapping a wedge previews it, and OK commits it', () => {
  const calls = renderPicker(FractionWheel, { value: '1/4', quickPicks: QUICK_PICKS });
  fireEvent.click(screen.getByRole('radio', { name: '1/8' }));
  expect(calls.previews).toEqual(['1/8']);
  fireEvent.click(screen.getByRole('button', { name: 'OK' }));
  expect(calls.commits).toEqual(['1/8']);
});

test('arrow keys move between wedges and Enter picks one as a preview', () => {
  const calls = renderPicker(FractionWheel, { value: '1/4', quickPicks: QUICK_PICKS });
  const firstWedge = screen.getByRole('radio', { name: '1/2' });
  fireEvent.keyDown(firstWedge, { key: 'ArrowRight' });
  const secondWedge = screen.getByRole('radio', { name: '1/4' });
  expect(document.activeElement).toBe(secondWedge);
  fireEvent.keyDown(secondWedge, { key: 'Enter' });
  expect(calls.previews).toEqual(['1/4']);
  expect(calls.commits).toEqual([]);
});

test('the arrow keys go round from the last wedge to the first', () => {
  renderPicker(FractionWheel, { value: '1/4', quickPicks: QUICK_PICKS });
  fireEvent.keyDown(screen.getByRole('radio', { name: '1/2' }), { key: 'ArrowLeft' });
  expect(document.activeElement).toBe(screen.getByRole('radio', { name: '1/8' }));
});

test('a typed 1/3 is committed as an exact fraction', () => {
  const calls = renderPicker(FractionWheel, { value: '1/4' });
  typeAndPressOk('1/3');
  expect(calls.commits).toEqual(['1/3']);
});

test('a whole fraction is committed as a number', () => {
  const calls = renderPicker(FractionWheel, { value: '1/4' });
  typeAndPressOk('6/2');
  expect(calls.commits).toEqual([3]);
});

test('a fraction that breaks the more-than rule is refused', () => {
  const calls = renderPicker(FractionWheel, { value: '1/4', rules: { more: 0 } });
  typeAndPressOk('0/4');
  expect(shownProblem().textContent).toBe('Pick a number more than 0.');
  expect(calls.commits).toEqual([]);
});
