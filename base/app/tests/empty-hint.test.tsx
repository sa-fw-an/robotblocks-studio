// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { addSwim, messagesDelivered } from './test-base';
import { showWindow } from './window-setup';

afterEach(cleanup);

function readHint(): string | undefined {
  return document.querySelector('.rbs-empty-hint')?.textContent;
}

test('a workspace with no blocks says what to do, until the first block comes', async () => {
  const { program } = await showWindow();
  expect(readHint()).toBe('Drag a block here, or open Examples.');

  await act(async () => {
    program.apply(addSwim('b1'));
    await messagesDelivered();
  });

  expect(readHint()).toBeUndefined();
});

test('Examples in the empty workspace line opens the examples', async () => {
  await showWindow();

  fireEvent.click(screen.getByRole('button', { name: 'Examples' }));

  expect(screen.getByRole('dialog', { name: 'Examples' })).toBeTruthy();
});
