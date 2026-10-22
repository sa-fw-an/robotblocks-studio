// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { BASE_ENGLISH, makeFindText, Welcome } from '../src/index';

afterEach(cleanup);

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

test('"Welcome picks a preset" (09 §17)', () => {
  const { chosen } = showWelcome();

  fireEvent.click(screen.getByRole('button', { name: /Small/ }));

  expect(chosen).toEqual(['small']);
});

test('the welcome can be skipped', () => {
  const { skipped } = showWelcome();

  fireEvent.click(screen.getByRole('button', { name: 'Skip' }));

  expect(skipped()).toBe(1);
});

test('the welcome asks who is using the app, without taking focus (09 §10.1)', () => {
  showWelcome();

  expect(
    screen.getByRole('region', { name: 'Who is using RobotBlocks Studio today?' }),
  ).toBeTruthy();
  expect(document.activeElement).toBe(document.body);
});
