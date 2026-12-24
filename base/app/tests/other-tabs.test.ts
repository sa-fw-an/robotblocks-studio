import { afterEach, expect, test, vi } from 'vitest';
import { watchOtherTabs } from '../src/storage/other-tabs';
import type { OtherTabs } from '../src/storage/other-tabs';

const openTabs: OtherTabs[] = [];

afterEach(() => {
  for (const tab of openTabs.splice(0)) tab.stop();
});

function openTab(warnings: string[]): OtherTabs {
  const tab = watchOtherTabs('robotblocks:/test/', {
    onOpenElsewhere: (projectId) => warnings.push(projectId),
    onSavedElsewhere: () => undefined,
  });
  openTabs.push(tab);
  return tab;
}

// Messages between tabs arrive a little later, like events. Only for a check that none arrived, which has nothing to wait for.
function messagesArrive(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 20);
  });
}

test('A project opened in a second tab shows the "open in another tab" warning', async () => {
  const firstWarnings: string[] = [];
  const secondWarnings: string[] = [];
  openTab(firstWarnings).announce('p1');
  await messagesArrive();

  openTab(secondWarnings).announce('p1');

  await vi.waitFor(() => {
    expect(secondWarnings).toEqual(['p1']);
  });
  expect(firstWarnings).toEqual([]);
});

test('two tabs with different projects open give no warning', async () => {
  const warnings: string[] = [];
  openTab(warnings).announce('p1');
  await messagesArrive();

  openTab(warnings).announce('p2');
  await messagesArrive();

  expect(warnings).toEqual([]);
});
