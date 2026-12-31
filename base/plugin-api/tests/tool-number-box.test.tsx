// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, test } from 'vitest';
import { ToolNumberBox } from '../src/index';

// Lets React know these tests drive it by hand, with act.
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

afterEach(() => {
  document.body.innerHTML = '';
});

function readSmall(typed: string): number | undefined {
  const number = Number(typed);
  return number >= 1 && number <= 20 ? number : undefined;
}

function showBox(value: number) {
  const place = document.createElement('div');
  document.body.append(place);
  const root = createRoot(place);
  const picked: number[] = [];
  const draw = (shown: number) => {
    act(() => {
      root.render(
        <ToolNumberBox
          label="Size"
          value={shown}
          read={readSmall}
          onPick={(number) => {
            picked.push(number);
            draw(number);
          }}
        />,
      );
    });
  };
  draw(value);
  const box = place.querySelector('input');
  if (box === null) throw new Error('The number box drew no box.');
  return { box, picked, draw };
}

// React hears typed text only when the value is set as a person sets it, past React's own setter.
function type(box: HTMLInputElement, text: string): void {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  act(() => {
    box.focus();
    setter?.set?.call(box, text);
    box.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

function leave(box: HTMLInputElement): void {
  act(() => {
    box.blur();
  });
}

function pressEnter(box: HTMLInputElement, isComposing = false): void {
  act(() => {
    box.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', isComposing, bubbles: true, cancelable: true }),
    );
  });
}

test('a typed number counts once, when the box is left', () => {
  const { box, picked } = showBox(4);

  type(box, '1');
  type(box, '12');
  expect(picked).toEqual([]);
  leave(box);

  expect(picked).toEqual([12]);
  expect(box.value).toBe('12');
});

test('Enter takes the number, but not while a word is being composed', () => {
  const { box, picked } = showBox(4);
  type(box, '7');

  pressEnter(box, true);
  expect(picked).toEqual([]);
  pressEnter(box);
  leave(box);

  expect(picked).toEqual([7]);
});

test('a number the tool refuses puts the old one back', () => {
  const { box, picked } = showBox(4);

  type(box, '99');
  leave(box);

  expect(picked).toEqual([]);
  expect(box.value).toBe('4');
});

test('the box follows a number that changes elsewhere, and leaving it untouched picks nothing', () => {
  const { box, picked, draw } = showBox(4);

  draw(9);
  leave(box);

  expect(box.value).toBe('9');
  expect(picked).toEqual([]);
});
