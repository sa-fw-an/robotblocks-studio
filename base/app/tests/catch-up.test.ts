// @vitest-environment happy-dom
import { expect, test, vi } from 'vitest';
import { startStorage } from './storage-base';
import { addSwim, messagesDelivered } from './test-base';

// Two tabs with the same project open, and `b1` added and saved in the second one.
async function editInSecondTab() {
  const first = await startStorage();
  await first.storage.openLastProject();
  const second = await startStorage(first.database);
  await second.storage.openLastProject();
  second.source.apply(addSwim('b1'));
  await messagesDelivered();
  await second.storage.flush();
  return first;
}

test('coming back to a tab shows what another tab saved into the same project', async () => {
  const first = await editInSecondTab();
  expect(first.program.read().blocks.b1).toBeUndefined();

  window.dispatchEvent(new Event('focus'));

  await vi.waitFor(() => {
    expect(first.program.read().blocks.b1).toBeDefined();
  });
});

test('a change here that still waits to be saved is not thrown away', async () => {
  const first = await editInSecondTab();
  first.source.apply(addSwim('b2'));
  await messagesDelivered();

  window.dispatchEvent(new Event('focus'));
  await messagesDelivered();

  expect(first.program.read().blocks.b2).toBeDefined();
});
