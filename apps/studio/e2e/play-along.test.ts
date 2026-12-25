import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { openTestProject } from './stage-page';
import { showTool } from './tool-page';

// One Start block that plays do, re and mi 4 as quarter notes.
async function openPlayAlong(page: Page): Promise<Locator> {
  await openApp(page);
  await pickPreset(page, 'Music');
  await openTestProject(page, 'do-re-mi.json');
  const tool = await showTool(page, 'Play along');
  await expect(tool.getByRole('status')).toHaveText('Ready when you are');
  return tool;
}

test('with Wait for me, the letter keys play the song to its end and every note counts', async ({
  page,
}) => {
  const tool = await openPlayAlong(page);

  await tool.getByRole('button', { name: 'Wait for me' }).click();
  await tool.getByRole('button', { name: 'Play', exact: true }).click();
  for (const [name, letter] of [
    ['do 4', 'a'],
    ['re 4', 's'],
    ['mi 4', 'd'],
  ] as const) {
    await expect(tool.getByRole('status')).toHaveText(`Waiting for ${name}`);
    await page.keyboard.press(letter);
  }

  await expect(tool.getByRole('heading', { name: 'You played every note!' })).toBeVisible();
  await expect(tool.getByRole('button', { name: 'Play again' })).toBeVisible();
});

test('a song nobody plays ends calmly, and Play along never changes the project', async ({
  page,
}) => {
  const tool = await openPlayAlong(page);

  await page.keyboard.press('Alt+Enter');

  await expect(tool.getByRole('heading', { name: 'You listened to the song' })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled();
});
