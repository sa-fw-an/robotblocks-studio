// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, test } from 'vitest';
import { ChoiceMenu } from '../src/index';
import type { MenuChoiceGroup } from '../src/index';

// Lets React know these tests drive it by hand, with act.
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

afterEach(() => {
  document.body.innerHTML = '';
});

function showOpenMenu(chosen: string[] = []): HTMLButtonElement {
  const choice = (name: string, isOn: boolean) => ({
    name,
    words: name,
    isOn,
    choose: () => {
      chosen.push(name);
    },
  });
  const groups: MenuChoiceGroup[] = [
    { isOneOf: false, choices: [choice('labels', true)] },
    { heading: 'Lines', isOneOf: true, choices: [choice('none', false), choice('squares', true)] },
  ];
  const place = document.createElement('div');
  document.body.append(place);
  act(() => {
    createRoot(place).render(<ChoiceMenu label="View" icon="eye" groups={groups} />);
  });
  const button = place.querySelector('button');
  if (button === null) throw new Error('The menu drew no button.');
  act(() => {
    button.focus();
    button.click();
  });
  return button;
}

function findMenu(): HTMLElement | null {
  return document.querySelector<HTMLElement>('[role="menu"]');
}

function pressKey(key: string): void {
  act(() => {
    document.activeElement?.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    );
  });
}

test('switches are menu checkboxes and one-of choices are menu radios, under their heading', () => {
  showOpenMenu();

  const rows = [...(findMenu()?.querySelectorAll('button') ?? [])].map((row) => [
    row.getAttribute('role'),
    row.textContent,
    row.getAttribute('aria-checked'),
  ]);

  expect(rows).toEqual([
    ['menuitemcheckbox', 'labels', 'true'],
    ['menuitemradio', 'none', 'false'],
    ['menuitemradio', 'squares', 'true'],
  ]);
  const headingId = findMenu()?.lastElementChild?.getAttribute('aria-labelledby') ?? '';
  expect(document.getElementById(headingId)?.textContent).toBe('Lines');
});

test('the arrows move the focus through every group and wrap round, and Home and End go to the ends', () => {
  showOpenMenu();
  expect(document.activeElement?.textContent).toBe('labels');

  pressKey('ArrowDown');
  expect(document.activeElement?.textContent).toBe('none');
  pressKey('End');
  expect(document.activeElement?.textContent).toBe('squares');
  pressKey('Home');
  expect(document.activeElement?.textContent).toBe('labels');
  pressKey('ArrowUp');
  expect(document.activeElement?.textContent).toBe('squares');
});

test('choosing a row acts, closes the menu and gives the button its focus back', () => {
  const chosen: string[] = [];
  const button = showOpenMenu(chosen);

  act(() => {
    findMenu()?.querySelectorAll('button')[1]?.click();
  });

  expect(chosen).toEqual(['none']);
  expect(findMenu()).toBeNull();
  expect(document.activeElement).toBe(button);
});

test('Escape closes the menu and gives the button its focus back', () => {
  const button = showOpenMenu();

  pressKey('Escape');

  expect(findMenu()).toBeNull();
  expect(document.activeElement).toBe(button);
});

function moveAndScroll(button: HTMLButtonElement): void {
  Object.defineProperty(button, 'getBoundingClientRect', { value: () => new DOMRect(0, -40) });
  act(() => {
    document.body.dispatchEvent(new Event('scroll'));
  });
}

test('a scroll that moves the button closes the menu', () => {
  moveAndScroll(showOpenMenu());

  expect(findMenu()).toBeNull();
});

test("on a phone a button that moves leaves the menu open, as it sits at the screen's bottom", () => {
  document.body.dataset.phoneView = 'stage';

  moveAndScroll(showOpenMenu());
  delete document.body.dataset.phoneView;

  expect(findMenu()).not.toBeNull();
});
