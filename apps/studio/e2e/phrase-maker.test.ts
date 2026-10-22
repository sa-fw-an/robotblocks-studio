import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { chooseProjectAction, openApp, pickPreset, workspaceBlocks } from './app-page';
import { PHONES } from './phone-page';

// One action, seven notes, three pitches and four rests.
const SAVED_BLOCKS = 15;

async function turnOnPlugin(page: Page, name: string): Promise<void> {
  await chooseProjectAction(page, 'Plugins and presets…');
  const screen = page.getByRole('dialog', { name: 'Plugins and presets' });
  await screen.getByRole('switch', { name }).click();
  // Its needs come along, after a question (03 §11.1).
  const question = screen.getByRole('alertdialog');
  if ((await question.count()) > 0) await question.getByRole('button', { name: 'Yes' }).click();
  await expect(screen.getByRole('switch', { name })).toBeChecked();
  await page.keyboard.press('Escape');
}

async function openPhraseMaker(page: Page): Promise<Locator> {
  await openApp(page);
  await pickPreset(page, 'Music');
  await turnOnPlugin(page, 'Phrase Maker');
  await chooseProjectAction(page, 'Tools…');
  await page
    .getByRole('dialog', { name: 'Tools' })
    .getByRole('button', { name: 'Phrase Maker' })
    .click();
  const tool = page.getByRole('dialog', { name: 'Phrase Maker' });
  await expect(tool).toBeVisible();
  return tool;
}

async function markMelody(tool: Locator): Promise<void> {
  for (const [row, note] of [
    ['sol 4', 1],
    ['mi 4', 2],
    ['re 4', 3],
  ] as const) {
    await tool.getByRole('button', { name: `${row}, note ${note}` }).click();
  }
}

test('build a melody in Phrase Maker, save it, undo it, redo it, and play it (12 §9 demo)', async ({
  page,
}) => {
  const tool = await openPhraseMaker(page);
  const blocksBefore = await workspaceBlocks(page).count();

  await markMelody(tool);
  await tool.getByRole('button', { name: 'Save as action' }).click();
  await expect(workspaceBlocks(page)).toHaveCount(blocksBefore + SAVED_BLOCKS);

  await tool.press('Control+z');
  await expect(workspaceBlocks(page)).toHaveCount(blocksBefore);
  await tool.press('Control+Shift+z');
  await expect(workspaceBlocks(page)).toHaveCount(blocksBefore + SAVED_BLOCKS);

  await tool.getByRole('button', { name: 'Play' }).click();
  await expect(tool.getByRole('button', { name: 'Stop' })).toBeVisible();
  await expect(tool.locator('td[data-playing]').first()).toBeVisible();
  await tool.getByRole('button', { name: 'Stop' }).click();
  await expect(tool.getByRole('button', { name: 'Play' })).toBeVisible();
});

for (const phone of PHONES) {
  test(`on an ${phone.name} phone the Phrase Maker is a sheet whose grid scrolls and saves`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: phone.width, height: phone.height });
    const tool = await openPhraseMaker(page);
    const box = await tool.boundingBox();
    expect(box?.width).toBe(phone.width);

    await tool.getByRole('button', { name: 'ti 4, note 7' }).scrollIntoViewIfNeeded();
    await tool.getByRole('button', { name: 'ti 4, note 7' }).click();
    await tool.getByRole('button', { name: 'Save as action' }).click();

    await expect(tool.getByRole('button', { name: 'ti 4, note 7' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.getByRole('status').filter({ hasText: 'Saved as an action.' })).toHaveCount(
      1,
    );
  });
}
