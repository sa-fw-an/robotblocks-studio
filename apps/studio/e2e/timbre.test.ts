import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { bodyOf, chooseProjectAction, openApp, openFile, workspace } from './app-page';
import { listen, tapSoundOutput } from './sound-tap';

const TIMBRE_BELL = readFileSync(new URL('../tests/projects/timbre-bell.json', import.meta.url));
// The least the preview must reach at its loudest, so it is clearly playing.
const PLAYING_DECIBELS = -50;
const LISTEN_MS = 1500;

async function turnOnTimbre(page: Page): Promise<void> {
  await chooseProjectAction(page, 'Plugins and presets…');
  const screen = page.getByRole('dialog', { name: 'Plugins and presets' });
  const timbre = screen.getByRole('switch', { name: 'Timbre' });
  if (!(await timbre.isChecked())) await timbre.click();
  // Timbre needs Tools, so the screen may ask to turn that on too.
  const question = screen.getByRole('alertdialog');
  if ((await question.count()) > 0) await question.getByRole('button', { name: 'Yes' }).click();
  await expect(timbre).toBeChecked();
  await page.keyboard.press('Escape');
  await expect(screen).toHaveCount(0);
}

function block(page: Page, words: RegExp) {
  return workspace(page).getByRole('treeitem', { name: words });
}

test('the Timbre tool builds a timbre, one undo takes a change back, and Play plays it', async ({
  page,
}) => {
  await tapSoundOutput(page);
  await openApp(page);
  await turnOnTimbre(page);
  const file = { name: 'timbre-bell.json', mimeType: 'application/json', buffer: TIMBRE_BELL };
  await openFile(page, file);
  await expect(block(page, /^FM synth/)).toBeVisible();

  const timbreBlock = block(page, /^timbre/);
  const press = await bodyOf(timbreBlock);
  await page.mouse.click(press.x, press.y);
  const tool = page.getByRole('dialog', { name: 'Timbre' });
  await expect(tool.getByText('Play it with set instrument timbre.bell.')).toBeVisible();

  await tool.getByRole('radio', { name: 'AM synth' }).check();
  await expect(block(page, /^AM synth/)).toBeVisible();
  await expect(block(page, /^FM synth/)).toHaveCount(0);

  await tool.getByRole('button', { name: 'Add a filter' }).click();
  await expect(block(page, /^filter/)).toBeVisible();
  await page.keyboard.press('ControlOrMeta+z');
  await expect(block(page, /^filter/)).toHaveCount(0);
  await expect(block(page, /^AM synth/)).toBeVisible();

  await tool.getByRole('button', { name: 'Play', exact: true }).click();
  const loudness = await listen(page, LISTEN_MS);
  expect(loudness.allDecibels).toBeGreaterThan(PLAYING_DECIBELS);
});
