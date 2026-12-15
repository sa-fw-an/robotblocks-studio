// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { makeProject } from './make-project';
import { showCode } from './show-code';

afterEach(cleanup);

const ONE_CLEAR = makeProject({ b1: { name: 'turtle.clear' } }, ['b1']);

async function editCode(text: string) {
  const shown = await showCode(ONE_CLEAR);
  fireEvent.click(screen.getByRole('button', { name: 'Edit code' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Code to make into blocks' }), {
    target: { value: text },
  });
  return shown;
}

async function pressMakeBlocksAndPlay() {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Make blocks and play' }));
    await Promise.resolve();
  });
}

test('Make blocks and play makes the blocks, then presses Play once', async () => {
  const { record } = await editCode('async function a(mouse) {\n  await mouse.penUp();\n}');

  await pressMakeBlocksAndPlay();

  expect(record.applied).toHaveLength(1);
  expect(record.plays).toBe(1);
});

test('Make blocks and play with a problem in the code plays nothing', async () => {
  const { record } = await editCode('async function a(mouse) {\n  await mouse.fly(3);\n}');

  await pressMakeBlocksAndPlay();

  expect(record.plays).toBe(0);
  expect(screen.getByRole('alert').textContent).toBe(
    "Line 2: “mouse.fly” isn't a block the code view knows.",
  );
});

test('when nothing starts on Play, the tool says why', async () => {
  const { record } = await editCode('async function a(mouse) {\n  await mouse.penUp();\n}');
  record.playStarts = false;

  await pressMakeBlocksAndPlay();

  expect(record.said).toContain(
    'The blocks match the code, but nothing starts on Play. Add a Start block.',
  );
});
