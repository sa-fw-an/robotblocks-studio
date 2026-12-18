import { expect, test } from '@playwright/test';
import type { Locator } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { openToolsList, shrinkTool, showTool, toolTitles } from './tool-page';

// Every tool follows the tool recipe: an action bar with one main action first, the work, and a status line.
// The Studio preset turns every tool plugin on.

// Ask is a chat docked beside the blocks and Planet fills the page, so neither is a tool window.
const NOT_WINDOWS = ['Ask', 'Planet'];

function sidewaysScroll(tool: Locator): Promise<number> {
  return tool.locator('.rbs-tool-body').evaluate((body) => body.scrollWidth - body.clientWidth);
}

function workWidth(tool: Locator): Promise<number> {
  return tool.locator('.rbs-tool-recipe-body').evaluate((work) => work.clientWidth);
}

async function checkRecipe(tool: Locator): Promise<void> {
  const actions = tool.locator('.rbs-tool-actions').first();
  await expect(tool.locator('.rbs-tool-main')).toHaveCount(1);
  await expect(actions.locator('button').first()).toHaveClass(/rbs-tool-main/);
  const playButtons = actions.getByRole('button', { name: /^Play\b/ });
  if ((await playButtons.count()) > 0) {
    await expect(tool.locator('.rbs-tool-main')).toHaveText(/^Play\b/);
  }
  await expect(tool.locator('.rbs-tool-status')).toHaveCount(1);
  await expect(tool.locator('.rbs-tool-status')).toHaveAttribute('role', 'status');
}

async function checkReflow(tool: Locator): Promise<void> {
  // A tool that opens docked, like Lessons, floats first, so it has a corner to shrink it by.
  const floatButton = tool.getByRole('button', { name: 'Float over the window' });
  if ((await floatButton.count()) > 0) await floatButton.click();
  await shrinkTool(tool);
  expect(await sidewaysScroll(tool)).toBeLessThanOrEqual(0);
  const smallWidth = await workWidth(tool);
  await tool.getByRole('button', { name: 'Maximize', exact: true }).click();
  await expect.poll(() => workWidth(tool)).toBeGreaterThan(smallWidth);
  expect(await sidewaysScroll(tool)).toBeLessThanOrEqual(0);
}

test('every tool follows the tool recipe, and its work reflows from its smallest size to maximized', async ({
  page,
}) => {
  test.setTimeout(180_000);
  await openApp(page);
  await pickPreset(page, 'Studio');
  const list = await openToolsList(page);
  const titles = await toolTitles(list);
  expect(titles.length).toBeGreaterThan(0);

  for (const title of titles.filter((name) => !NOT_WINDOWS.includes(name))) {
    await test.step(title, async () => {
      const tool = await showTool(page, title);
      await checkRecipe(tool);
      await checkReflow(tool);
      // The check changes nothing in the tool, so it closes without asking.
      await tool.getByRole('button', { name: 'Close', exact: true }).click();
      await expect(tool).toHaveCount(0);
    });
  }
});

test('the tools list shows the tool groups in order, with any tools that name none last', async ({
  page,
}) => {
  await openApp(page);
  await pickPreset(page, 'Studio');
  const list = await openToolsList(page);

  const headings = await list.getByRole('heading', { level: 3 }).allInnerTexts();

  // Another plugin's group, like Lessons' Learn, may come before the tools plugin's own groups.
  const makeMusicAt = headings.indexOf('Make music');
  expect(headings.slice(makeMusicAt, makeMusicAt + 2)).toEqual(['Make music', 'Pitch and scales']);
  // Only tools that name no group go under More tools, and only when there are some.
  if (headings.includes('More tools')) expect(headings.at(-1)).toBe('More tools');
  await expect(
    list.getByRole('region', { name: 'Make music' }).getByRole('button', { name: /^Arpeggio/ }),
  ).toContainText('Turn a chord into a pattern');
});
