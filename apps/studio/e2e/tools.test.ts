import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { turnOnPlugins } from './settings-page';
import { workspaceBlocks } from './workspace-page';
import { PHONES, bottomBar, sidewaysOverflow, smallControls } from './phone-page';
import { showTool, shrinkTool } from './tool-page';

const TOOL_PLUGINS = ['Mode wheel', 'Tempo', 'Meter', 'Music keyboard', 'Status'];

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

test.beforeEach(async ({ page }) => {
  await openApp(page);
  await pickPreset(page, 'Music');
  await turnOnPlugins(page, TOOL_PLUGINS);
});

test('the Mode wheel, Tempo and Music keyboard each write blocks, undo them and close', async ({
  page,
}) => {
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

test('the Mode wheel in 19 steps shows 19 wedges and writes set temperament and define mode, undone in one step', async ({
  page,
}) => {
  const wheel = await showTool(page, 'Mode wheel');
  await wheel.getByRole('button', { name: /^Steps to the octave/ }).click();
  await page.getByRole('option', { name: '19 equal steps' }).click();

  await expect(wheel.getByRole('checkbox')).toHaveCount(19);
  await expect(wheel.getByRole('status')).toHaveText('major: 7 notes, steps 3 3 2 3 3 3 2');
  await makeBlocksThenUndo(page, wheel, 9);
  await closeTool(wheel);
});

test('the Mode wheel in just intonation names its notes and writes set temperament just, and 12 steps come back as they were', async ({
  page,
}) => {
  const wheel = await showTool(page, 'Mode wheel');
  await wheel.getByRole('checkbox', { name: 'do♯' }).click();
  const tuning = wheel.getByRole('button', { name: /^Steps to the octave/ });
  await tuning.click();
  await page.getByRole('option', { name: 'Just intonation' }).click();

  await expect(wheel.getByRole('checkbox', { name: 'D♭' })).toHaveAttribute('aria-checked', 'true');
  await makeBlocksThenUndo(page, wheel, 10);
  await tuning.click();
  await page.getByRole('option', { name: '12 equal steps' }).click();
  await expect(wheel.getByRole('checkbox', { name: 'do♯' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await closeTool(wheel);
});

test('the corner of a tool window makes it smaller and selects no text', async ({ page }) => {
  const meter = await showTool(page, 'Meter');
  const wide = (await meter.boundingBox())?.width ?? 0;

  await shrinkTool(meter);

  expect((await meter.boundingBox())?.width).toBeLessThan(wide);
  expect(await page.evaluate(() => String(getSelection()))).toBe('');
});

test('the Status tool says nothing is running until Play, and the Meter tool plays its beats', async ({
  page,
}) => {
  const status = await showTool(page, 'Status');
  await expect(status).toContainText('Nothing is running');
  await closeTool(status);

  const meter = await showTool(page, 'Meter');
  await meter.getByRole('button', { name: 'Beat 2' }).click();
  await expect(meter.getByRole('button', { name: 'Beat 2' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await meter.getByRole('button', { name: 'Play' }).click();
  await expect(meter.getByRole('button', { name: 'Stop' })).toBeVisible();
  await meter.getByRole('button', { name: 'Stop' }).click();
  await closeTool(meter);
});

for (const phone of PHONES) {
  test(`on a ${phone.name} phone a tool is a full-screen sheet with full touch targets and no sideways scroll`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: phone.width, height: phone.height });
    await expect(bottomBar(page)).toBeVisible();
    const keyboard = await showTool(page, 'Music keyboard');

    await expect(keyboard).toHaveAttribute('data-mode', 'sheet');
    expect(await sidewaysOverflow(page)).toBe(0);
    expect(await smallControls(page)).toEqual([]);
    await closeTool(keyboard);
  });
}
