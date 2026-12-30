// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { trapTab } from '../tools/trap-tab';

afterEach(cleanup);

test('Tab goes round a layer that ends in a box that is off, and counts a part with a tabindex', () => {
  render(
    <div role="dialog" onKeyDown={trapTab}>
      <button type="button" />
      <div role="group" tabIndex={0} />
      <textarea disabled />
    </div>,
  );
  const first = screen.getByRole('button');
  const last = screen.getByRole('group');
  last.focus();

  fireEvent.keyDown(last, { key: 'Tab' });
  expect(document.activeElement).toBe(first);

  fireEvent.keyDown(first, { key: 'Tab', shiftKey: true });
  expect(document.activeElement).toBe(last);
});
