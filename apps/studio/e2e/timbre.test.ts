import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openApp } from './app-page';
import { turnOnPlugins } from './settings-page';
import { openFile } from './open-project-page';
import { workspace } from './workspace-page';
import { bodyOf } from './pointer-page';
import { listen, tapSoundOutput } from './sound-tap';
import { dropdownArrow } from './tool-page';

const TIMBRE_BELL = readFileSync(new URL('../tests/projects/timbre-bell.json', import.meta.url));
// The least the preview must reach at its loudest, so it is clearly playing.
const PLAYING_DECIBELS = -50;
const LISTEN_MS = 1500;

function block(page: Page, words: RegExp) {
  return workspace(page).getByRole('treeitem', { name: words });
}

// Opens the bell project and its Timbre tool, from a click on the timbre block.
async function openBellTimbre(page: Page): Promise<Locator> {
  await openApp(page);
  await turnOnPlugins(page, ['Timbre']);
  const file = { name: 'timbre-bell.json', mimeType: 'application/json', buffer: TIMBRE_BELL };
  await openFile(page, file);
  await expect(block(page, /^FM synth/)).toBeVisible();

  const press = await bodyOf(block(page, /^timbre/));
  await page.mouse.click(press.x, press.y);
  const tool = page.getByRole('dialog', { name: 'Timbre' });
  await expect(tool.getByText('Play it with set instrument timbre.bell.')).toBeVisible();
  return tool;
}

// Presses the tool's Play and checks the preview is clearly heard.
async function expectPlayHeard(page: Page, tool: Locator): Promise<void> {
  const listening = listen(page, LISTEN_MS);
  await tool.getByRole('button', { name: 'Play', exact: true }).click();
  const loudness = await listening;
  expect(loudness.allDecibels).toBeGreaterThan(PLAYING_DECIBELS);
}

test('the Timbre tool builds a timbre, one undo takes a change back, and Play plays it', async ({
  page,
}) => {
  await tapSoundOutput(page);
  const tool = await openBellTimbre(page);

  await tool.getByRole('button', { name: 'AM synth' }).click();
  await expect(block(page, /^AM synth/)).toBeVisible();
  await expect(block(page, /^FM synth/)).toHaveCount(0);

  await tool.getByRole('button', { name: 'Add a filter' }).click();
  await expect(block(page, /^filter/)).toBeVisible();
  await page.keyboard.press('ControlOrMeta+z');
  await expect(block(page, /^filter/)).toHaveCount(0);
  await expect(block(page, /^AM synth/)).toBeVisible();

  await expectPlayHeard(page, tool);
});

test('the Effects part adds an effect block inside the timbre, and Play plays through it', async ({
  page,
}) => {
  await tapSoundOutput(page);
  const tool = await openBellTimbre(page);

  await tool.getByRole('button', { name: 'Tremolo' }).click();
  await expect(block(page, /^tremolo/)).toBeVisible();
  await expect(tool.getByRole('slider', { name: 'depth' })).toHaveValue('50');

  await expectPlayHeard(page, tool);
});

test("the Timbre tool's dropdowns show the arrow every tool window shares", async ({ page }) => {
  const tool = await openBellTimbre(page);
  await tool.getByRole('button', { name: 'Add a filter' }).click();

  await expect(dropdownArrow(tool)).toBeVisible();
});

test('an FM timbre saved before it had a harmonicity opens with 3, as it always sounded', async ({
  page,
}) => {
  const tool = await openBellTimbre(page);

  await expect(tool.getByRole('slider', { name: 'harmonicity' })).toHaveValue('3');
});
