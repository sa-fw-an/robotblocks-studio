// @vitest-environment happy-dom
import { act, useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, test } from 'vitest';
import { ToolActions, ToolChoices, ToolStatusLine } from '../src/index';
import type { ToolAction } from '../src/index';

// Lets React know these tests drive it by hand, with act.
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

afterEach(() => {
  document.body.innerHTML = '';
});

function show(view: ReactNode): HTMLElement {
  const place = document.createElement('div');
  document.body.append(place);
  act(() => {
    createRoot(place).render(view);
  });
  return place;
}

function makeAction(name: string, pressed: string[] = []): ToolAction {
  return {
    name,
    label: name,
    act: () => {
      pressed.push(name);
    },
  };
}

function pressKey(key: string): void {
  act(() => {
    document.activeElement?.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    );
  });
}

function click(element: Element | null | undefined): void {
  act(() => {
    if (element instanceof HTMLElement) element.click();
  });
}

function showBarWithMore(pressed: string[] = []): HTMLElement {
  const more = {
    label: 'More',
    items: ['Rename', 'Share', 'Delete'].map((name) => makeAction(name, pressed)),
  };
  return show(<ToolActions main={makeAction('Play')} others={[makeAction('Stop')]} more={more} />);
}

test('the action bar shows exactly one main action, and it comes first', () => {
  const place = showBarWithMore();

  const buttons = place.querySelectorAll('.rbs-tool-actions > button');
  expect(place.querySelectorAll('.rbs-tool-main')).toHaveLength(1);
  expect(buttons[0]?.textContent).toBe('Play');
  expect(buttons[0]?.className).toBe('rbs-tool-main');
});

test('Undo in the bar keeps its words apart from its icon, so a narrow window can show the icon alone', () => {
  const undo: ToolAction = { ...makeAction('Undo'), icon: 'undo' };

  const place = show(<ToolActions main={makeAction('Play')} others={[undo]} />);

  expect(place.querySelector('.rbs-tool-undo .rbs-tool-words')?.textContent).toBe('Undo');
});

test('the more button opens a menu and focuses its first item', () => {
  const place = showBarWithMore();
  const opener = place.querySelector('[aria-haspopup="menu"]');

  click(opener);

  expect(opener?.getAttribute('aria-expanded')).toBe('true');
  expect(place.querySelector('[role="menu"]')).not.toBeNull();
  expect(document.activeElement?.textContent).toBe('Rename');
});

// Safari focuses the nearest part around a pressed button that can have the focus, not the button.
test('a press on an action counts in Safari, where the pressed button gets no focus', () => {
  const pressed: string[] = [];
  const place = showBarWithMore(pressed);
  click(place.querySelector('[aria-haspopup="menu"]'));
  const share = place.querySelectorAll('[role="menuitem"]')[1];

  act(() => {
    share?.parentElement?.closest<HTMLElement>('[tabindex]')?.focus();
    if (share?.closest('[tabindex]') === null) (document.activeElement as HTMLElement).blur();
  });
  click(share);

  expect(pressed).toEqual(['Share']);
});

test('arrow keys move through the menu and wrap round', () => {
  const place = showBarWithMore();
  click(place.querySelector('[aria-haspopup="menu"]'));

  pressKey('ArrowUp');
  expect(document.activeElement?.textContent).toBe('Delete');
  pressKey('ArrowDown');
  expect(document.activeElement?.textContent).toBe('Rename');
  pressKey('End');
  expect(document.activeElement?.textContent).toBe('Delete');
});

test('Escape closes the menu and gives focus back to its button', () => {
  const place = showBarWithMore();
  const opener = place.querySelector('[aria-haspopup="menu"]');
  click(opener);

  pressKey('Escape');

  expect(place.querySelector('[role="menu"]')).toBeNull();
  expect(document.activeElement).toBe(opener);
});

test('Escape closes only the menu when all its actions are off', () => {
  const items = [{ ...makeAction('Clear'), isDisabled: true }];
  const place = show(<ToolActions main={makeAction('Play')} more={{ label: 'More', items }} />);
  const opener = place.querySelector<HTMLElement>('[aria-haspopup="menu"]');
  opener?.focus();
  click(opener);
  let isLeftForTheWindow = false;
  place.addEventListener('keydown', (event) => {
    isLeftForTheWindow = !event.defaultPrevented;
  });

  pressKey('Escape');

  expect(place.querySelector('[role="menu"]')).toBeNull();
  expect(isLeftForTheWindow).toBe(false);
});

test('picking a menu item closes the menu and does the action', () => {
  const pressed: string[] = [];
  const place = showBarWithMore(pressed);
  click(place.querySelector('[aria-haspopup="menu"]'));

  click(
    [...place.querySelectorAll('[role="menuitem"]')].find((item) => item.textContent === 'Share'),
  );

  expect(pressed).toEqual(['Share']);
  expect(place.querySelector('[role="menu"]')).toBeNull();
});

test('the chosen chip is pressed and the others are not', () => {
  const choices = ['major', 'minor'].map((value) => ({ value, label: value }));
  const chosen: string[] = [];
  const place = show(
    <ToolChoices
      label="Scale"
      choices={choices}
      chosen="minor"
      onChoose={(value) => chosen.push(value)}
    />,
  );

  const chips = place.querySelectorAll('[role="group"] button');
  expect([...chips].map((chip) => chip.getAttribute('aria-pressed'))).toEqual(['false', 'true']);
  click(chips[0]);
  expect(chosen).toEqual(['major']);
});

test('the status line is a polite live region, marked when it tells of a problem', () => {
  const place = show(<ToolStatusLine words="Could not save" isProblem />);

  const line = place.querySelector('[role="status"]');
  expect(line?.getAttribute('aria-live')).toBe('polite');
  expect(line?.hasAttribute('data-problem')).toBe(true);
});

test('an action that turns itself off hands the focus to the main action', () => {
  function Bar() {
    const [isOff, setIsOff] = useState(false);
    const reset = {
      ...makeAction('Reset'),
      isDisabled: isOff,
      act: () => {
        setIsOff(true);
      },
    };
    return <ToolActions main={makeAction('Play')} others={[reset]} />;
  }
  const place = show(<Bar />);
  const [play, reset] = place.querySelectorAll('button');
  reset?.focus();

  click(reset);

  expect(document.activeElement).toBe(play);
});
