// @vitest-environment happy-dom
import { afterEach, expect, test, vi } from 'vitest';
import { startStorage } from './storage-base';
import { addSwim, messagesDelivered } from './test-base';

afterEach(() => {
  vi.restoreAllMocks();
});

// Long enough for a tab that comes back to have read the stored project and opened it, were it to.
function wouldHaveCaughtUp(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 20));
}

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
  await wouldHaveCaughtUp();

  expect(first.program.read().blocks.b2).toBeDefined();
});

test('an edit saved after the user goes to the other window shows there too, so the next edit keeps it', async () => {
  const first = await startStorage(undefined, undefined, 'side-by-side');
  await first.storage.openLastProject();
  const second = await startStorage(first.database, undefined, 'side-by-side');
  await second.storage.openLastProject();
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  first.source.apply(addSwim('left'));
  await messagesDelivered();

  window.dispatchEvent(new Event('focus'));
  await first.storage.flush();

  await vi.waitFor(() => {
    expect(second.program.read().blocks.left).toBeDefined();
  });
});

test('leaving a window saves its waiting change at once', async () => {
  const first = await startStorage();
  await first.storage.openLastProject();
  first.source.apply(addSwim('b1'));
  await messagesDelivered();

  window.dispatchEvent(new Event('blur'));

  await vi.waitFor(async () => {
    const stored = await first.storage.readStoredProject(first.program.read().id);
    expect(stored?.blocks.b1).toBeDefined();
  });
});

test('coming back to a tab shows a new name given in another tab', async () => {
  const first = await editInSecondTab();
  const second = await startStorage(first.database);
  await second.storage.openLastProject();
  await second.storage.renameProject(second.program.read().id, 'Rain');

  window.dispatchEvent(new Event('focus'));

  await vi.waitFor(() => {
    expect(first.program.read().title).toBe('Rain');
  });
});

test('coming back to a tab changes nothing when no other tab saved', async () => {
  const first = await startStorage();
  await first.storage.openLastProject();
  first.source.apply(addSwim('b1'));
  await messagesDelivered();
  await first.storage.flush();
  const before = first.program.read();

  window.dispatchEvent(new Event('focus'));
  await wouldHaveCaughtUp();

  expect(first.program.read()).toBe(before);
});

test('coming back to a tab never takes its project out of a room it is shared in', async () => {
  const first = await editInSecondTab();
  const shared = first.program.share({ seq: 0, onWaiting: () => undefined });

  window.dispatchEvent(new Event('focus'));
  await wouldHaveCaughtUp();

  expect(shared.isOn()).toBe(true);
});
