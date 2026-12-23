// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { makeProject } from './make-project';
import { showCode } from './show-code';

afterEach(cleanup);

// Start calls spin, which calls itself, and ping; ping and pong call each other.
const LOOPS = makeProject(
  {
    s1: { name: 'logic.start', inside: { do: 'c1' } },
    c1: { name: 'logic.do', slots: { name: 'spin' }, next: 'c2' },
    c2: { name: 'logic.do', slots: { name: 'ping' } },
    a1: { name: 'logic.action', slots: { name: 'spin' }, inside: { do: 'c3' } },
    c3: { name: 'logic.do', slots: { name: 'spin' } },
    a2: { name: 'logic.action', slots: { name: 'ping' }, inside: { do: 'c4' } },
    c4: { name: 'logic.do', slots: { name: 'pong' } },
    a3: { name: 'logic.action', slots: { name: 'pong' }, inside: { do: 'c5' } },
    c5: { name: 'logic.do', slots: { name: 'ping' } },
  },
  ['s1', 'a1', 'a2', 'a3'],
);

async function showMap() {
  const shown = await showCode(LOOPS);
  fireEvent.click(screen.getByRole('button', { name: 'Code map' }));
  return shown;
}

function filterBy(words: string): void {
  fireEvent.change(screen.getByRole('searchbox', { name: 'Find a stack by its name' }), {
    target: { value: words },
  });
}

test('each action that calls itself says how, and a line above the map names them all', async () => {
  await showMap();

  expect(screen.getByRole('button', { name: 'action spin. It calls itself' })).toBeTruthy();
  expect(
    screen.getByRole('button', { name: 'action ping. It calls itself through pong' }),
  ).toBeTruthy();
  expect(screen.getByText(/These actions call themselves: spin, ping, pong/)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Start' }).textContent).not.toContain('↻');
});

test('the filter keeps the named stack and its callers, still marked as a loop', async () => {
  await showMap();

  filterBy('spin');

  expect(screen.getByRole('button', { name: 'action spin. It calls itself' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Start' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: /^action pong/ })).toBeNull();
});

test('a filter that matches nothing says so', async () => {
  await showMap();

  filterBy('zebra');

  expect(screen.getByText('No stack has that name.')).toBeTruthy();
});

test('Zoom in makes the map bigger, and the percentage puts it back', async () => {
  await showMap();
  const widthNow = () => Number(document.querySelector('.code-map-picture')?.getAttribute('width'));
  const width = widthNow();

  fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
  expect(widthNow()).toBe(width * 1.25);

  fireEvent.click(screen.getByRole('button', { name: '125%, back to normal size' }));
  expect(widthNow()).toBe(width);
});

test('an action whose name has $ signs shows it as it is', async () => {
  await showCode(makeProject({ a1: { name: 'logic.action', slots: { name: '$$' } } }, ['a1']));

  fireEvent.click(screen.getByRole('button', { name: 'Code map' }));

  expect(screen.getByRole('button', { name: 'action $$' })).toBeTruthy();
});

test('Space on a box shows its stack, and does not scroll', async () => {
  const { record } = await showMap();
  const box = screen.getByRole('button', { name: 'Start' });

  // False when the browser's own job for the key, scrolling, was stopped.
  const canScroll = fireEvent.keyDown(box, { key: ' ' });

  expect(record.shown).toEqual(['s1']);
  expect(canScroll).toBe(false);
});

test('dragging an empty place moves the view, and a press on a box still shows its stack', async () => {
  const { record } = await showMap();
  const map = screen.getByRole('group', { name: 'Code map' });
  map.setPointerCapture = () => undefined;
  map.scrollLeft = 100;

  fireEvent.pointerDown(map, { pointerType: 'mouse', button: 0, clientX: 50, clientY: 0 });
  fireEvent.pointerMove(map, { clientX: 20, clientY: 0 });
  fireEvent.pointerUp(map);
  fireEvent.pointerMove(map, { clientX: 0, clientY: 0 });
  expect(map.scrollLeft).toBe(130);

  fireEvent.click(screen.getByRole('button', { name: /^action pong/ }));
  expect(record.shown).toEqual(['a3']);
});
