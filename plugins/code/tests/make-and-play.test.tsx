// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { editCode } from './show-code';

afterEach(cleanup);

async function pressMakeBlocksAndPlay() {
  fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
  await act(async () => {
    fireEvent.click(screen.getByRole('menuitem', { name: 'Make blocks and play' }));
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

test('when nothing starts on Play, the console says why', async () => {
  const { record } = await editCode('async function a(mouse) {\n  await mouse.penUp();\n}');
  record.playStarts = false;

  await pressMakeBlocksAndPlay();

  expect(screen.getByRole('log').textContent).toContain(
    'Nothing starts on Play. Add a Start block.',
  );
});

test('Play with edited code runs it as blocks of its own, and changes nothing in the project', async () => {
  const { record } = await editCode('async function a(mouse) {\n  await mouse.penUp();\n}');

  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    await Promise.resolve();
  });

  expect(record.applied).toHaveLength(0);
  expect(record.plays).toBe(0);
  expect(record.ran).toHaveLength(1);
  const blocks = Object.values(record.ran[0]?.project.blocks ?? {});
  expect(blocks.map((block) => block.name)).toEqual(['turtle.pen-up']);
});

test('Play with a problem in the edited code puts it in the console and marks its line', async () => {
  await editCode('async function a(mouse) {\n  await mouse.fly(3);\n}');

  fireEvent.click(screen.getByRole('button', { name: 'Play' }));

  expect(screen.getByRole('log').textContent).toContain('Line 2:');
  expect(document.querySelector('.code-line-numbers [data-problem]')?.textContent).toBe('2');
});
