// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { BASE_ENGLISH, makeFindText, Welcome } from '../src/index';

// The picker eases out before it chooses; with reduced motion it chooses at once, so the tests stay short.
beforeEach(() => {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduce') }));
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const findText = makeFindText(BASE_ENGLISH, BASE_ENGLISH);
const PRESETS = [
  { id: 'small', title: 'Small', about: 'For first steps', picture: 'small.svg#picture' },
  { id: 'big', title: 'Big', about: 'For everything', color: 'sea.wave' },
];

function showPicker() {
  const chosen: string[] = [];
  let skipCount = 0;
  render(
    <Welcome
      presets={PRESETS}
      findText={findText}
      choose={(id) => chosen.push(id)}
      defaultPreset="big"
      skip={() => (skipCount += 1)}
    />,
  );
  return { chosen, skipped: () => skipCount };
}

function card(name: string): HTMLElement {
  return screen.getByRole('radio', { name });
}

function pressStart(): void {
  fireEvent.click(screen.getByRole('button', { name: 'Start' }));
  vi.runAllTimers();
}

test('the picker asks who is making today and picks the default card, which Skip gives', () => {
  showPicker();

  expect(screen.getByRole('dialog', { name: "Who's making today?" })).toBeTruthy();
  expect(card('Big').getAttribute('aria-checked')).toBe('true');
  expect(document.activeElement).toBe(card('Big'));
});

test('Start chooses the picked card', () => {
  const { chosen } = showPicker();

  fireEvent.click(card('Small'));
  pressStart();

  expect(chosen).toEqual(['small']);
});

test('the arrow keys move the pick and Enter chooses it', () => {
  const { chosen } = showPicker();

  fireEvent.keyDown(card('Big'), { key: 'ArrowLeft' });
  fireEvent.keyDown(card('Small'), { key: 'Enter' });
  vi.runAllTimers();

  expect(document.activeElement).toBe(card('Small'));
  expect(chosen).toEqual(['small']);
});

test('the arrow keys go round from the last card to the first', () => {
  showPicker();

  fireEvent.keyDown(card('Big'), { key: 'ArrowRight' });

  expect(card('Small').getAttribute('aria-checked')).toBe('true');
});

test('the picker can be skipped', () => {
  const { skipped, chosen } = showPicker();

  fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
  vi.runAllTimers();

  expect(skipped()).toBe(1);
  expect(chosen).toEqual([]);
});

test('a card shows its picture and its line', () => {
  showPicker();

  expect(card('Small').querySelector('use')?.getAttribute('href')).toBe('small.svg#picture');
  expect(card('Small').getAttribute('aria-describedby')).toBeTruthy();
  expect(screen.getByText('For first steps')).toBeTruthy();
});

test('with full motion the picker eases out before it chooses, and chooses once', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  const { chosen } = showPicker();

  fireEvent.click(screen.getByRole('button', { name: 'Start' }));
  fireEvent.click(screen.getByRole('button', { name: 'Start' }));
  expect(chosen).toEqual([]);
  vi.runAllTimers();

  expect(chosen).toEqual(['big']);
});
