// @vitest-environment happy-dom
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
    onOpenOnlyHere: () => warnings.splice(0),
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

test('the warning goes when the other tab leaves, and stays while a third tab has the project', async () => {
  const warnings: string[] = [];
  const [first, second] = [openTab([]), openTab([])];
  first.announce('p1');
  second.announce('p1');
  openTab(warnings).announce('p1');
  await messagesArrive();

  first.announce('p2');
  await messagesArrive();
  expect(warnings).toContain('p1');

  second.announce('p3');
  await vi.waitFor(() => {
    expect(warnings).toEqual([]);
  });
});

test('a tab that is going away no longer answers that it has the project open', async () => {
  const warnings: string[] = [];
  openTab([]).announce('p1');
  window.dispatchEvent(new Event('pagehide'));

  openTab(warnings).announce('p1');
  await messagesArrive();

  expect(warnings).toEqual([]);
});

test('a tab the Back button brings back warns again', async () => {
  const warnings: string[] = [];
  openTab([]).announce('p1');
  window.dispatchEvent(new Event('pagehide'));
  window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }));

  openTab(warnings).announce('p1');

  await vi.waitFor(() => {
    expect(warnings).toEqual(['p1']);
  });
});

test('the warning goes when another project opens here', async () => {
  const warnings: string[] = [];
  openTab([]).announce('p1');
  const here = openTab(warnings);
  here.announce('p1');
  await vi.waitFor(() => {
    expect(warnings).toEqual(['p1']);
  });

  here.announce('p2');

  expect(warnings).toEqual([]);
});
