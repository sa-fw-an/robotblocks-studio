import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { turnOnPlugins } from './settings-page';
import { workspaceBlocks } from './workspace-page';
import { sidewaysOverflow, smallControls } from './phone-page';
import { openTestProject } from './stage-page';
import { openTool, showTool, shrinkTool } from './tool-page';

async function closeTool(tool: Locator): Promise<void> {
  await tool.getByRole('button', { name: 'Close', exact: true }).click();
  const question = tool.page().getByRole('alertdialog');
  if ((await question.count()) > 0) await question.getByRole('button', { name: 'Close' }).click();
  await expect(tool).toHaveCount(0);
}

// Make blocks adds the tool's blocks; one Ctrl+Z inside the tool takes all of them back.
async function makeBlocksThenUndo(page: Page, tool: Locator, added: number): Promise<void> {
  const before = await workspaceBlocks(page).count();
  await tool.getByRole('button', { name: 'Make blocks' }).click();
  await expect(workspaceBlocks(page)).toHaveCount(before + added);
  await tool.press('ControlOrMeta+z');
  await expect(workspaceBlocks(page)).toHaveCount(before);
}

test('the Mode wheel, Tempo and Music keyboard each write blocks, undo them and close', async ({
  page,
}) => {
  await openApp(page);
  await turnOnPlugins(page, ['Mode wheel', 'Tempo', 'Music keyboard']);
  const wheel = await showTool(page, 'Mode wheel');
  await wheel.getByRole('checkbox', { name: 'do♯' }).click();
  await makeBlocksThenUndo(page, wheel, 9);
  await closeTool(wheel);

  const tempo = await showTool(page, 'Tempo');
  await tempo.getByRole('button', { name: 'Faster' }).click();
  await expect(tempo.getByRole('spinbutton', { name: 'Beats per minute' })).toHaveValue('99');
  await makeBlocksThenUndo(page, tempo, 1);
  await closeTool(tempo);

  const keyboard = await showTool(page, 'Music keyboard');
  await keyboard.getByRole('button', { name: 'mi 4' }).click();
  await expect(keyboard.getByRole('list', { name: 'Recorded notes' })).toContainText('mi 4');
  await makeBlocksThenUndo(page, keyboard, 3);
  await closeTool(keyboard);
});

test('the corner of a tool window makes it smaller and selects no text', async ({ page }) => {
  const meter = await openTool(page, 'Meter');
  const wide = (await meter.boundingBox())?.width ?? 0;

  await shrinkTool(meter);

  expect((await meter.boundingBox())?.width).toBeLessThan(wide);
  expect(await page.evaluate(() => String(getSelection()))).toBe('');
});

// The three pitch tools read their blocks, so the project holds one of each.
const PHONE_TOOLS = [
  'Music keyboard',
  'Tempo',
  'Pitch staircase',
  'Pitch slider',
  'Arpeggio',
  'Chord builder',
  'Temperament',
  'Rhythm maker',
  'Phrase maker',
];

test.describe('on a phone', () => {
  test.use({ viewport: { width: 360, height: 800 }, hasTouch: true, isMobile: true });

  test('every tool is a full-screen sheet with full touch targets and no sideways scroll', async ({
    page,
  }) => {
    await openApp(page);
    await pickPreset(page, 'Studio');
    await openTestProject(page, 'pitch-tools.json');
    for (const title of PHONE_TOOLS) {
      const tool = await showTool(page, title);
      await expect(tool).toHaveAttribute('data-mode', 'sheet');
      expect(await sidewaysOverflow(page), title).toBe(0);
      expect(await smallControls(page), title).toEqual([]);
      await closeTool(tool);
    }
  });
});
