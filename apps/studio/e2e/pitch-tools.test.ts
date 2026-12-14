import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { chooseTheme, openApp, pickPreset, workspace, workspaceBlocks } from './app-page';
import { seriousFailures } from './axe-page';
import { PHONES, sidewaysOverflow, smallControls } from './phone-page';
import { openTestProject } from './stage-page';
import { showTool } from './tool-page';

// Opens a project holding a Pitch Staircase (sol 3, do 4), a Pitch Slider (440 and 220 Hz) and a
// three-step Arpeggio (a 1/8 note of la 4), turning their plugins on.
async function openPitchTools(page: Page): Promise<void> {
  await openApp(page);
  await pickPreset(page, 'Music');
  await openTestProject(page, 'pitch-tools.json');
  await page
    .getByRole('alertdialog', { name: 'Turn on plugins?' })
    .getByRole('button', { name: 'Turn on' })
    .click();
  // The tools' plugins are on once their blocks are no longer placeholders.
  await expect(workspace(page).locator('[data-block="s1"]')).toHaveAttribute(
    'aria-label',
    /^pitch staircase/,
  );
}

// Clicks a tool block to open its tool.
async function clickToolBlock(page: Page, blockId: string, title: string): Promise<Locator> {
  await workspace(page)
    .locator(`[data-block="${blockId}"]`)
    .click({ position: { x: 30, y: 12 } });
  const tool = page.getByRole('dialog', { name: title });
  await expect(tool).toBeVisible();
  return tool;
}

async function openToolBlock(page: Page, blockId: string, title: string): Promise<Locator> {
  await openPitchTools(page);
  return clickToolBlock(page, blockId, title);
}

// Presses Save as action and gives how many blocks the workspace had before.
async function saveAsAction(page: Page, tool: Locator): Promise<number> {
  const blocksBefore = await workspaceBlocks(page).count();
  await tool.getByRole('button', { name: 'Save as action' }).click();
  return blocksBefore;
}

test('a Pitch Staircase block opens stairs from its pitches, and Save as action writes them', async ({
  page,
}) => {
  const tool = await openToolBlock(page, 's1', 'Pitch Staircase');
  const stairs = tool.getByRole('list', { name: 'Stairs' }).getByRole('listitem');
  await expect(stairs).toHaveCount(2);

  await tool.getByRole('button', { name: /^196\.00 Hz, sol 3/ }).click();
  await expect(stairs).toHaveCount(3);
  await expect(stairs.first()).toContainText('294.00 Hz');
  const blocksBefore = await saveAsAction(page, tool);

  // The action, one block per stair, and a times block in the made stair's hertz (196 × 3/2).
  await expect(workspaceBlocks(page)).toHaveCount(blocksBefore + 1 + 3 + 1);
});

test('a Pitch Slider block opens a slider for each hertz block, moved by the arrow keys', async ({
  page,
}) => {
  const tool = await openToolBlock(page, 'h1', 'Pitch Slider');
  const first = tool.getByRole('slider', { name: 'Slider 1' });
  await expect(first).toHaveAttribute('aria-valuetext', '440.00 Hz');
  await expect(tool.getByRole('slider', { name: 'Slider 2' })).toHaveAttribute(
    'aria-valuetext',
    '220.00 Hz',
  );

  await first.press('Shift+ArrowUp');
  await expect(first).toHaveAttribute('aria-valuetext', '880.00 Hz');
  const blocksBefore = await saveAsAction(page, tool);

  // The action, then a note holding a hertz block for each slider.
  await expect(workspaceBlocks(page)).toHaveCount(blocksBefore + 5);
});

test('an Arpeggio block opens a grid of its steps; marks are made by keyboard and saved as an action', async ({
  page,
}) => {
  const tool = await openToolBlock(page, 'a1', 'Arpeggio');
  const grid = tool.getByRole('table', { name: 'Arpeggio steps' });
  await expect(grid.getByRole('button')).toHaveCount(13 * 3);

  await grid.getByRole('button', { name: 'Step 1, 0 semitones up' }).focus();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await expect(grid.getByRole('button', { name: 'Step 1, 2 semitones up' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  const blocksBefore = await saveAsAction(page, tool);

  // The action; step 1 is a transpose holding a note and its pitch; steps 2 and 3 a note and a rest each.
  await expect(workspaceBlocks(page)).toHaveCount(blocksBefore + 1 + 3 + 2 * 2);
});

const THEMES = ['Light', 'Dark', 'High contrast'];
const TOOLS = [
  { block: 's1', title: 'Pitch Staircase' },
  { block: 'h1', title: 'Pitch Slider' },
  { block: 'a1', title: 'Arpeggio' },
];

for (const theme of THEMES) {
  test(`Zero serious accessibility failures in the three pitch tools (${theme})`, async ({
    page,
  }) => {
    await openPitchTools(page);
    await chooseTheme(page, theme);
    for (const tool of TOOLS) {
      const toolWindow = await clickToolBlock(page, tool.block, tool.title);

      expect(await seriousFailures(page)).toEqual([]);
      await toolWindow.getByRole('button', { name: 'Close', exact: true }).click();
    }
  });
}

for (const phone of PHONES) {
  test(`on a ${phone.name} phone each pitch tool is a full-screen sheet with full touch targets and no sideways scroll`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: phone.width, height: phone.height });
    await openPitchTools(page);
    for (const tool of TOOLS) {
      const toolWindow = await showTool(page, tool.title);

      await expect(toolWindow).toHaveAttribute('data-mode', 'sheet');
      expect(await sidewaysOverflow(page)).toBe(0);
      expect(await smallControls(page)).toEqual([]);
      await toolWindow.getByRole('button', { name: 'Close', exact: true }).click();
    }
  });
}
