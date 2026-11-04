// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import type { PlainObject, ProjectBlock } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import { fakeProgram } from './fake-program';
import { chooseEditMode, showLiveScore } from './show-live-score';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

async function showMove(moveBlock: ProjectBlock, moved: PlainObject) {
  const { program, applied } = fakeProgram({ t1: moveBlock });
  const liveScore = await showLiveScore((base) => {
    base.program = program;
  });
  chooseEditMode();
  const data = { thread: 1, block: 't1', ...moved };
  await liveScore.send({ name: 'turtle.moved', data, runTime: 0 });
  const move = document.querySelector('[data-block="t1"]') ?? document.body;
  return { liveScore, applied, move };
}

const FORWARD_100: ProjectBlock = { name: 'turtle.forward', slots: { steps: 100 } };

test('F2 on a move opens its number, and Enter writes it to the block in one edit step', async () => {
  const { liveScore, applied, move } = await showMove(FORWARD_100, {
    kind: 'forward',
    amount: 100,
  });

  fireEvent.keyDown(move, { key: 'F2' });
  const box = screen.getByRole('spinbutton', { name: 'steps' });
  fireEvent.change(box, { target: { value: '50' } });
  fireEvent.keyDown(box, { key: 'Enter' });
  await liveScore.send();

  expect(applied).toEqual([
    {
      label: 'live-score.steps.move',
      source: 'tool',
      changes: [{ kind: 'setSlot', id: 't1', slot: 'steps', before: 100, after: 50 }],
      focus: ['t1'],
    },
  ]);
  expect(document.querySelector('[data-block="t1"] title')?.textContent).toBe('forward 50');
});

test('a double-click on set x/y opens a box for each number, and Escape writes nothing', async () => {
  const { applied, move } = await showMove(
    { name: 'turtle.set-xy', slots: { x: 10, y: 20 } },
    { kind: 'setXY', x: 10, y: 20 },
  );

  fireEvent.doubleClick(move);
  const xBox = screen.getByRole('spinbutton', { name: 'x' });
  expect(screen.getByRole('spinbutton', { name: 'y' })).toBeTruthy();
  fireEvent.keyDown(xBox, { key: 'Escape' });

  expect(screen.queryByRole('spinbutton')).toBeNull();
  expect(applied).toEqual([]);
});

test('a move whose number comes from a plugged block opens no box, and says why', async () => {
  const { move } = await showMove(
    { name: 'turtle.forward', slots: { steps: { block: 'b9' } } },
    { kind: 'forward', amount: 30 },
  );

  fireEvent.keyDown(move, { key: 'F2' });

  expect(screen.queryByRole('spinbutton')).toBeNull();
  expect(screen.getByRole('status').textContent).toBe(
    'This comes from other blocks. Change it in the blocks.',
  );
});
