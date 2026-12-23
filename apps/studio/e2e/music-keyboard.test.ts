import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { openTestProject } from './stage-page';
import { workspace, workspaceBlocks } from './workspace-page';
import { dropdown } from './dropdown-page';
import { chooseTheme } from './settings-page';
import { openTool } from './tool-page';

// Longer than the 100 ms in which presses make one chord, so each key is a note of its own.
const HOLD_MILLISECONDS = 300;
// The narrowest window that still shows tool windows rather than phone sheets squeezes each note's controls.
const NARROW_WINDOW = { width: 700, height: 800 };

// Opens a project whose Music keyboard block holds do to sol 4, then clicks the block to open the tool.
async function openKeyboardBlock(page: Page): Promise<Locator> {
  await openApp(page);
  await pickPreset(page, 'Music');
  await openTestProject(page, 'keyboard-do-to-sol.json');
  const keyboardBlock = workspace(page).locator('[data-block="k1"]');
  await expect(keyboardBlock).toHaveAttribute('aria-label', /^music keyboard/);
  await keyboardBlock.click({ position: { x: 30, y: 12 } });
  return page.getByRole('dialog', { name: 'Music keyboard' });
}

async function holdKeys(page: Page, tool: Locator, names: readonly string[]): Promise<void> {
  for (const name of names) {
    await tool.getByRole('button', { name, exact: true }).hover();
    await page.mouse.down();
    await page.waitForTimeout(HOLD_MILLISECONDS);
    await page.mouse.up();
  }
}

test('a Music keyboard block holding do to sol opens a keyboard of just those keys, and Make blocks writes the edited notes', async ({
  page,
}) => {
  const tool = await openKeyboardBlock(page);
  const keys = tool.getByRole('group', { name: 'Piano keys' }).getByRole('button');
  await expect(keys).toHaveText(['do', 're', 'mi', 'fa', 'sol']);
  await expect(tool.getByRole('spinbutton', { name: 'Tempo (beats per minute)' })).toHaveValue(
    '120',
  );

  await holdKeys(page, tool, ['do 4', 're 4', 'mi 4']);
  const recorded = tool.getByRole('list', { name: 'Recorded notes' });
  await expect(recorded).toContainText('mi 4');
  const notes = recorded.getByRole('listitem');
  const notesBefore = await notes.count();
  expect(notesBefore).toBeGreaterThanOrEqual(3);
  await tool.getByRole('button', { name: 'Delete note 1' }).click();
  await expect(notes).toHaveCount(notesBefore - 1);
  const blocksBefore = await workspaceBlocks(page).count();
  await tool.getByRole('button', { name: 'Make blocks' }).click();

  // set-tempo, then each note shown, holding its pitch or a rest.
  await expect(workspaceBlocks(page)).toHaveCount(blocksBefore + 1 + 2 * (notesBefore - 1));
});

test("each recorded note's length picker ends before its Split button begins, even in a narrow window", async ({
  page,
}) => {
  await page.setViewportSize(NARROW_WINDOW);
  const tool = await openKeyboardBlock(page);
  await holdKeys(page, tool, ['do 4']);

  const picker = await dropdown(tool, 'Length of note 1').boundingBox();
  const split = await tool.getByRole('button', { name: 'Split note 1 in two' }).boundingBox();
  expect(picker).not.toBeNull();
  expect(split).not.toBeNull();
  expect((picker?.x ?? 0) + (picker?.width ?? 0)).toBeLessThanOrEqual(split?.x ?? 0);
});

test('the Metronome counts in on the status line, and Clear in the more menu empties the recorded notes', async ({
  page,
}) => {
  const tool = await openKeyboardBlock(page);
  await tool.getByRole('button', { name: 'Metronome' }).click();
  await expect(tool.getByRole('status')).toContainText('Recording starts in');

  await holdKeys(page, tool, ['do 4']);
  const notes = tool.getByRole('list', { name: 'Recorded notes' }).getByRole('listitem');
  await expect(notes).not.toHaveCount(0);
  await tool.getByRole('button', { name: 'More actions' }).click();
  await tool.getByRole('menuitem', { name: 'Clear' }).click();

  await expect(notes).toHaveCount(0);
});

test('the computer keys play as soon as the tool opens, a picked note takes a new key, and Update blocks changes the same blocks', async ({
  page,
}) => {
  const tool = await openKeyboardBlock(page);
  const recorded = tool.getByRole('list', { name: 'Recorded notes' });

  await page.keyboard.press('a', { delay: HOLD_MILLISECONDS });
  await tool.getByRole('button', { name: 'Make blocks' }).click();
  // The keyboard block's own pitches are named do to sol. The tool writes the recorded note with a letter.
  const pitches = (words: string) =>
    workspace(page).getByRole('treeitem', { name: new RegExp(`^pitch ${words}`) });
  await expect(pitches('C 4')).toHaveCount(1);
  const count = await workspaceBlocks(page).count();
  await recorded.getByRole('button', { name: 'do 4, play new keys for note 1' }).click();
  await page.keyboard.press('d', { delay: HOLD_MILLISECONDS });
  await expect(recorded).toContainText('mi 4');
  await tool.getByRole('button', { name: 'Update blocks' }).click();

  await expect(pitches('E 4')).toHaveCount(1);
  await expect(pitches('C 4')).toHaveCount(0);
  await expect(workspaceBlocks(page)).toHaveCount(count);
});

test('the white keys are lighter than the black keys in the Dark theme too', async ({ page }) => {
  const keyboard = await openTool(page, 'Music keyboard');
  await chooseTheme(page, 'Dark');

  const [white, black] = await Promise.all(
    [':not([data-black])', '[data-black]'].map((kind) =>
      keyboard
        .locator(`.music-keyboard-piano .music-keyboard-key${kind}`)
        .first()
        .evaluate((key) => Number(/\d+/.exec(getComputedStyle(key).backgroundColor)?.[0])),
    ),
  );

  expect(white).toBeGreaterThan(200);
  expect(black).toBeLessThan(50);
});
