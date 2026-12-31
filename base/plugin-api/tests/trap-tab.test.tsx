// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, test } from 'vitest';
import { trapTab } from '../src/index';

// Lets React know these tests drive it by hand, with act.
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

function pressTab(shiftKey = false): void {
  act(() => {
    document.activeElement?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true, cancelable: true }),
    );
  });
}

test('Tab goes round a layer that ends in a box that is off, and counts a part with a tabindex', () => {
  const place = document.createElement('div');
  document.body.append(place);
  act(() => {
    createRoot(place).render(
      <div role="dialog" onKeyDown={trapTab}>
        <button type="button" />
        <div role="group" tabIndex={0} />
        <textarea disabled />
      </div>,
    );
  });
  const first = place.querySelector('button');
  const last = place.querySelector<HTMLElement>('[role="group"]');
  last?.focus();

  pressTab();
  expect(document.activeElement).toBe(first);

  pressTab(true);
  expect(document.activeElement).toBe(last);
});
