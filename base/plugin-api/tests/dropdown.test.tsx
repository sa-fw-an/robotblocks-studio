// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, test } from 'vitest';
import { Dropdown } from '../src/index';
import type { DropdownOption } from '../src/index';
import { placeList } from '../src/dropdown-place';

// Lets React know these tests drive it by hand, with act.
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

afterEach(() => {
  document.body.innerHTML = '';
});

const LANGUAGES: DropdownOption[] = [
  { value: 'en', label: 'English' },
  { value: 'es', label: 'Español', description: 'Spanish' },
  { value: 'fr', label: 'Français' },
  { value: 'fi', label: 'Finnish' },
];

function showDropdown(options = LANGUAGES, chosen: string[] = []): HTMLButtonElement {
  const place = document.createElement('div');
  document.body.append(place);
  act(() => {
    createRoot(place).render(
      <Dropdown
        label="Language"
        options={options}
        value="en"
        onChange={(value) => {
          chosen.push(value);
        }}
      />,
    );
  });
  const button = place.querySelector('button');
  if (button === null) throw new Error('The dropdown drew no button.');
  return button;
}

function pressKey(key: string, timeStamp = 0): void {
  act(() => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    Object.defineProperty(event, 'timeStamp', { value: timeStamp });
    document.activeElement?.dispatchEvent(event);
  });
}

function openWithKey(button: HTMLButtonElement, key = 'ArrowDown'): HTMLElement {
  act(() => {
    button.focus();
  });
  pressKey(key);
  const list = document.querySelector<HTMLElement>('[role="listbox"]');
  if (list === null) throw new Error('The list did not open.');
  return list;
}

function activeWords(list: HTMLElement): string | null | undefined {
  const activeId = list.getAttribute('aria-activedescendant') ?? '';
  return document.getElementById(activeId)?.querySelector('span span')?.textContent;
}

test('the button shows the current choice and says it opens a list box', () => {
  const button = showDropdown();

  expect(button.getAttribute('aria-haspopup')).toBe('listbox');
  expect(button.getAttribute('aria-expanded')).toBe('false');
  expect(button.querySelector('.rbs-dropdown-value')?.textContent).toBe('English');
});

test('ArrowDown opens the list with focus on it and the chosen option marked', () => {
  const button = showDropdown();

  const list = openWithKey(button);

  expect(button.getAttribute('aria-expanded')).toBe('true');
  expect(document.activeElement).toBe(list);
  const selected = list.querySelectorAll('[role="option"][aria-selected="true"]');
  expect(selected).toHaveLength(1);
  expect(selected[0]?.textContent).toBe('English');
  expect(activeWords(list)).toBe('English');
});

test('arrows, Home and End move the highlight and stop at the ends', () => {
  const list = openWithKey(showDropdown());

  pressKey('ArrowUp');
  expect(activeWords(list)).toBe('English');
  pressKey('End');
  expect(activeWords(list)).toBe('Finnish');
  pressKey('ArrowDown');
  expect(activeWords(list)).toBe('Finnish');
  pressKey('Home');
  expect(activeWords(list)).toBe('English');
});

test('Enter chooses the highlighted option, closes the list and gives focus back', () => {
  const chosen: string[] = [];
  const button = showDropdown(LANGUAGES, chosen);
  openWithKey(button);

  pressKey('ArrowDown');
  pressKey('Enter');

  expect(chosen).toEqual(['es']);
  expect(document.querySelector('[role="listbox"]')).toBeNull();
  expect(document.activeElement).toBe(button);
});

test('a click on an option chooses it', () => {
  const chosen: string[] = [];
  openWithKey(showDropdown(LANGUAGES, chosen));

  const options = document.querySelectorAll<HTMLElement>('[role="option"]');
  act(() => {
    options[2]?.click();
  });

  expect(chosen).toEqual(['fr']);
});

test('Escape closes the list without choosing and returns focus to the button', () => {
  const chosen: string[] = [];
  const button = showDropdown(LANGUAGES, chosen);
  openWithKey(button);

  pressKey('ArrowDown');
  pressKey('Escape');

  expect(chosen).toEqual([]);
  expect(document.querySelector('[role="listbox"]')).toBeNull();
  expect(button.getAttribute('aria-expanded')).toBe('false');
  expect(document.activeElement).toBe(button);
});

function scrollThePage(): void {
  act(() => {
    document.body.dispatchEvent(new Event('scroll'));
  });
}

test('a scroll event that arrives after the list opened, with the button still in place, leaves the list open', () => {
  openWithKey(showDropdown());

  scrollThePage();

  expect(document.querySelector('[role="listbox"]')).not.toBeNull();
});

test('a scroll that moves the button closes the list, so it never drifts away from it', () => {
  const button = showDropdown();
  openWithKey(button);
  Object.defineProperty(button, 'getBoundingClientRect', { value: () => new DOMRect(0, -40) });

  scrollThePage();

  expect(document.querySelector('[role="listbox"]')).toBeNull();
});

test("on a phone a button that moves leaves the list open, as it sits at the screen's bottom", () => {
  const button = showDropdown();
  document.body.dataset.phoneView = 'blocks';
  openWithKey(button);
  Object.defineProperty(button, 'getBoundingClientRect', { value: () => new DOMRect(0, -40) });

  scrollThePage();
  delete document.body.dataset.phoneView;

  expect(document.querySelector('[role="listbox"]')).not.toBeNull();
});

test('typing letters finds the option whose words start with them', () => {
  const list = openWithKey(showDropdown());

  pressKey('f', 1000);
  expect(activeWords(list)).toBe('Français');
  pressKey('i', 1100);
  expect(activeWords(list)).toBe('Finnish');
});

test('typing the same letter again after a pause steps to the next option with it', () => {
  const list = openWithKey(showDropdown());

  pressKey('e', 1000);
  expect(activeWords(list)).toBe('Español');
  pressKey('e', 5000);
  expect(activeWords(list)).toBe('English');
});

test('an option shows its description, and grouped options sit under their heading', () => {
  const grouped: DropdownOption[] = [
    { value: 'a', label: 'Light', group: 'Plain' },
    { value: 'b', label: 'Dark', group: 'Plain' },
    { value: 'c', label: 'High contrast', group: 'Easier to see', description: 'Strong edges' },
  ];
  openWithKey(showDropdown(grouped));

  const groups = document.querySelectorAll('[role="listbox"] > [role="group"]');
  expect(groups).toHaveLength(2);
  const heading = document.getElementById(groups[1]?.getAttribute('aria-labelledby') ?? '');
  expect(heading?.textContent).toBe('Easier to see');
  expect(groups[1]?.querySelector('.rbs-dropdown-description')?.textContent).toBe('Strong edges');
});

test('the list opens below its button, or above it near the bottom of the screen', () => {
  const screen = { width: 800, height: 600 };
  const list = { width: 160, height: 200 };
  const nearTop = { top: 40, bottom: 76, left: 20, right: 180, width: 160 };
  const nearBottom = { top: 520, bottom: 556, left: 20, right: 180, width: 160 };

  expect(placeList(nearTop, list, screen, false)).toMatchObject({ top: 80 });
  expect(placeList(nearBottom, list, screen, false)).toMatchObject({ bottom: 84 });
});

test('in right-to-left the list lines up with the right edge of its button', () => {
  const button = { top: 40, bottom: 76, left: 500, right: 700, width: 200 };

  const spot = placeList(button, { width: 160, height: 100 }, { width: 800, height: 600 }, true);

  expect(spot).toMatchObject({ right: 100 });
});

test('a dropdown with an icon shows only the icon, named by its label, and still opens its list', () => {
  const place = document.createElement('div');
  document.body.append(place);
  act(() => {
    createRoot(place).render(
      <Dropdown label="Grid" icon="grid" options={LANGUAGES} value="en" onChange={() => {}} />,
    );
  });
  const button = place.querySelector('button');
  act(() => {
    button?.click();
  });

  expect([button?.getAttribute('aria-label'), button?.textContent]).toEqual(['Grid', '']);
  expect(document.querySelectorAll('[role="option"]')).toHaveLength(4);
});

test('a press on the button of an open list closes it, also in Safari, which gives the button no focus', () => {
  const button = showDropdown();
  act(() => {
    button.click();
  });

  act(() => {
    button.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    (document.activeElement as HTMLElement).blur();
  });
  act(() => {
    button.click();
  });

  expect(document.querySelector('[role="listbox"]')).toBeNull();
});
