// @vitest-environment happy-dom
import { cleanup, fireEvent, renderHook } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { useCloseOnPressOutside } from '../src/press-outside';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

test('the press listener is added once, however often the panel draws again', () => {
  const adding = vi.spyOn(document, 'addEventListener');
  const inside = { current: null };
  const drawn = renderHook(
    (close: () => void) => {
      useCloseOnPressOutside(inside, close);
    },
    { initialProps: () => undefined },
  );

  drawn.rerender(() => undefined);
  drawn.rerender(() => undefined);

  expect(adding.mock.calls.filter(([name]) => name === 'pointerdown')).toHaveLength(1);
});

test('a press outside calls the newest close', () => {
  const inside = { current: null };
  const newestClose = vi.fn();
  const drawn = renderHook(
    (close: () => void) => {
      useCloseOnPressOutside(inside, close);
    },
    { initialProps: () => undefined },
  );
  drawn.rerender(newestClose);

  fireEvent.pointerDown(document.body);

  expect(newestClose).toHaveBeenCalledOnce();
});

test('a press on an open dropdown list does not close the panel that holds the dropdown', () => {
  const inside = { current: null };
  const close = vi.fn();
  renderHook(() => {
    useCloseOnPressOutside(inside, close);
  });
  const list = document.createElement('div');
  list.className = 'rbs-dropdown-list';
  document.body.append(list);

  fireEvent.pointerDown(list);

  expect(close).not.toHaveBeenCalled();
  list.remove();
});

test('the focus moving out closes the panel, but not on its way in or between the panel and its opener', () => {
  const makeButton = () => document.createElement('button');
  const [opener, first, last, next] = [makeButton(), makeButton(), makeButton(), makeButton()];
  const panel = document.createElement('div');
  panel.append(first, last);
  document.body.append(opener, panel, next);
  const close = vi.fn();
  renderHook(() => {
    useCloseOnPressOutside({ current: panel }, close, opener);
  });

  for (const button of [next, first, last, opener, first]) button.focus();
  expect(close).not.toHaveBeenCalled();
  next.focus();

  expect(close).toHaveBeenCalledOnce();
  for (const element of [opener, panel, next]) element.remove();
});
