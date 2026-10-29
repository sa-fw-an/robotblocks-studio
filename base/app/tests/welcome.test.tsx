// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { BASE_ENGLISH, makeFindText, Welcome } from '../src/index';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const findText = makeFindText(BASE_ENGLISH, BASE_ENGLISH);
const PRESETS = [
  { id: 'small', title: 'Small', about: 'For first steps' },
  { id: 'big', title: 'Big', about: 'For everything' },
];

function showWelcome() {
  const chosen: string[] = [];
  let skipCount = 0;
  render(
    <Welcome
      presets={PRESETS}
      findText={findText}
      choose={(id) => chosen.push(id)}
      skip={() => (skipCount += 1)}
    />,
  );
  return { chosen, skipped: () => skipCount };
}

function reduceMotion(): void {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduce') }));
}

test('"Welcome picks a preset" (09 §17)', async () => {
  const { chosen } = showWelcome();

  fireEvent.click(screen.getByRole('button', { name: /Small/ }));

  await waitFor(() => {
    expect(chosen).toEqual(['small']);
  });
});

test('the welcome can be skipped', async () => {
  const { skipped } = showWelcome();

  fireEvent.click(screen.getByRole('button', { name: 'Skip' }));

  await waitFor(() => {
    expect(skipped()).toBe(1);
  });
});

test('the picked card shows it is chosen while the welcome eases out', () => {
  const { chosen } = showWelcome();

  fireEvent.click(screen.getByRole('button', { name: /Small/ }));

  expect(screen.getByRole('button', { name: /Small/ }).dataset.chosen).toBe('true');
  expect(chosen).toEqual([]);
});

test('with reduced motion the choice is made at once', () => {
  reduceMotion();
  const { chosen } = showWelcome();

  fireEvent.click(screen.getByRole('button', { name: /Small/ }));

  expect(chosen).toEqual(['small']);
});

test('the welcome asks who is using the app, without taking focus (09 §10.1)', () => {
  showWelcome();

  expect(
    screen.getByRole('region', { name: 'Who is using RobotBlocks Studio today?' }),
  ).toBeTruthy();
  expect(document.activeElement).toBe(document.body);
});
