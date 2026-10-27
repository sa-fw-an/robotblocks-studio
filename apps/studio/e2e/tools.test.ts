import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { chooseProjectAction, openApp, pickPreset, workspaceBlocks } from './app-page';
import { PHONES, sidewaysOverflow, smallControls } from './phone-page';

const TOOL_PLUGINS = ['Mode wheel', 'Tempo', 'Meter', 'Music Keyboard', 'Status'];

// Turns each plugin on, saying Yes when the screen offers to turn on what it needs (03 §11).
async function turnOnPlugins(page: Page, names: readonly string[]): Promise<void> {
  await chooseProjectAction(page, 'Plugins and presets…');
  const screen = page.getByRole('dialog', { name: 'Plugins and presets' });
  for (const name of names) {
    await screen.getByRole('switch', { name, exact: true }).click();
    const question = screen.getByRole('alertdialog');
    if ((await question.count()) > 0) await question.getByRole('button', { name: 'Yes' }).click();
    await expect(screen.getByRole('switch', { name, exact: true })).toBeChecked();
  }
  await screen.getByRole('button', { name: 'Close plugins and presets' }).click();
}

async function openTool(page: Page, title: string): Promise<Locator> {
  await chooseProjectAction(page, 'Tools…');
  await page.getByRole('dialog', { name: 'Tools' }).getByRole('button', { name: title }).click();
  const tool = page.getByRole('dialog', { name: title });
  await expect(tool).toBeVisible();
  return tool;
}

async function closeTool(tool: Locator): Promise<void> {
  await tool.getByRole('button', { name: 'Close', exact: true }).click();
  const question = tool.getByRole('alertdialog');
  if ((await question.count()) > 0) await question.getByRole('button', { name: 'Close' }).click();
  await expect(tool).toHaveCount(0);
}

// Make blocks adds the tool's blocks; one Ctrl+Z inside the tool takes all of them back (09 §6.2).
async function makeBlocksThenUndo(page: Page, tool: Locator, added: number): Promise<void> {
  const before = await workspaceBlocks(page).count();
  await tool.getByRole('button', { name: 'Make blocks' }).click();
  await expect(workspaceBlocks(page)).toHaveCount(before + added);
  await tool.getByRole('button', { name: 'Make blocks' }).press('ControlOrMeta+z');
  await expect(workspaceBlocks(page)).toHaveCount(before);
}

test.beforeEach(async ({ page }) => {
  await openApp(page);
  await pickPreset(page, 'Music');
  await turnOnPlugins(page, TOOL_PLUGINS);
});

test('"Every tool that writes blocks undoes in one step": the Mode wheel, Tempo and Music Keyboard each write blocks, undo them and close', async ({
  page,
}) => {
  const wheel = await openTool(page, 'Mode wheel');
  await wheel.getByRole('checkbox', { name: 'do♯' }).click();
  await makeBlocksThenUndo(page, wheel, 9);
  await closeTool(wheel);

  const tempo = await openTool(page, 'Tempo');
  await tempo.getByRole('button', { name: 'Faster' }).click();
  await expect(tempo.getByRole('spinbutton', { name: 'Beats per minute' })).toHaveValue('99');
  await makeBlocksThenUndo(page, tempo, 1);
  await closeTool(tempo);

  const keyboard = await openTool(page, 'Music Keyboard');
  await keyboard.getByRole('button', { name: 'mi 4' }).click();
  await expect(keyboard.getByRole('list', { name: 'Recorded notes' })).toContainText('mi 4');
  await makeBlocksThenUndo(page, keyboard, 3);
  await closeTool(keyboard);
});

test('the Status tool says nothing is running until Play, and the Meter tool plays its beats', async ({
  page,
}) => {
  const status = await openTool(page, 'Status');
  await expect(status).toContainText('Nothing is running');
  await closeTool(status);

  const meter = await openTool(page, 'Meter');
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
    const keyboard = await openTool(page, 'Music Keyboard');

    await expect(keyboard).toHaveAttribute('data-mode', 'sheet');
    expect(await sidewaysOverflow(page)).toBe(0);
    expect(await smallControls(page)).toEqual([]);
    await closeTool(keyboard);
  });
}
