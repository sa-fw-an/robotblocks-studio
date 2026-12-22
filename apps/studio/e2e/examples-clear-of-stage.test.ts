import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { openApp, pickPreset } from './app-page';
import { openExample } from './open-project-page';
import { openPluginsPage } from './settings-page';
import { overlaps, readStackBoxes, readStageBox } from './stack-boxes';

type ExampleEntry = { title: string };

// The list is a file we ship, read the same way the app reads it.
const EXAMPLES = JSON.parse(
  readFileSync(new URL('../examples/examples.json', import.meta.url), 'utf8'),
) as ExampleEntry[];
const LAPTOP_WINDOW = { width: 1280, height: 800 };
const TABLET_WINDOW = { width: 1024, height: 768 };
// Opening every example in one test takes minutes, so the list is cut into groups that run side by side.
const GROUP_SIZE = 30;

test.use({ viewport: LAPTOP_WINDOW });

// With every plugin on, no example stops to ask to turn one on, and no block shows as a grey placeholder.
async function turnOnEveryPlugin(page: Page): Promise<void> {
  const screen = await openPluginsPage(page);
  await screen.getByRole('button', { name: 'Turn all on' }).click();
  await expect(screen.getByRole('switch', { checked: false })).toHaveCount(0);
  await page.keyboard.press('Escape');
}

// The title can change a moment before the new stacks are drawn, so wait until two reads agree.
async function waitForStacksToSettle(page: Page): Promise<void> {
  let lastRead = '';
  await expect
    .poll(async () => {
      const read = JSON.stringify(await readStackBoxes(page));
      const isSame = read === lastRead;
      lastRead = read;
      return isSame;
    })
    .toBe(true);
}

async function listStacksUnderStage(page: Page) {
  const stage = await readStageBox(page);
  const boxes = await readStackBoxes(page);
  return boxes.filter((box) => overlaps(box, stage));
}

for (let start = 0; start < EXAMPLES.length; start += GROUP_SIZE) {
  const group = EXAMPLES.slice(start, start + GROUP_SIZE);
  const first = group[0]?.title;
  const last = group.at(-1)?.title;

  test(`examples ${first} to ${last} open with no stack under the stage window`, async ({
    page,
  }) => {
    test.setTimeout(group.length * 10_000);
    await openApp(page);
    await pickPreset(page, 'Skip');
    await turnOnEveryPlugin(page);
    const examplesWithStacksUnder: string[] = [];

    for (const { title } of group) {
      await openExample(page, title);
      await waitForStacksToSettle(page);
      const under = await listStacksUnderStage(page);
      if (under.length > 0) examplesWithStacksUnder.push(`${title}: ${under.length} stacks`);
    }

    expect(examplesWithStacksUnder).toEqual([]);
  });
}

test('on a tablet an example and a lesson open with no stack under the stage window', async ({
  page,
}) => {
  await page.setViewportSize(TABLET_WINDOW);
  await openApp(page);
  await pickPreset(page, 'Skip');
  await turnOnEveryPlugin(page);

  await openExample(page, 'Winter waltz');
  await waitForStacksToSettle(page);
  expect(await listStacksUnderStage(page)).toEqual([]);

  const rail = page.getByRole('navigation', { name: 'Palettes and tools' });
  await rail.getByRole('button', { name: 'Tools', exact: true }).click();
  const sidePanel = page.getByRole('region', { name: 'Side panel' });
  await sidePanel.getByRole('button', { name: /^Lessons/ }).click();
  await page.getByRole('button', { name: /Echo Island/ }).click();
  await page.getByRole('button', { name: 'Open the lesson' }).click();
  await waitForStacksToSettle(page);
  expect(await listStacksUnderStage(page)).toEqual([]);
});
