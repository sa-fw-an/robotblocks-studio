import { expect, test } from '@playwright/test';
import type { Locator } from '@playwright/test';
import { chooseLanguage, chooseTheme } from './settings-page';
import { workspaceBlocks } from './workspace-page';
import { seriousFailures } from './axe-page';
import { openFromBlock, openPhraseAndRhythm } from './phrase-and-rhythm-page';
import { PHONES, sidewaysOverflow } from './phone-page';
import { openTool } from './tool-page';

// Snare: an action, a repeat, a note and a drum. Kick: an action, a note and a drum.
const DRUM_MACHINE_BLOCKS = 7;

// A whole ring's box has the hole in its middle, so the click lands near the top of the ring instead.
async function clickRingTop(ring: Locator): Promise<void> {
  const box = await ring.boundingBox();
  if (box === null) throw new Error('The ring is not on the page');
  await ring.click({ position: { x: box.width / 2, y: 4 } });
}

// Where the middle of a piece is, as a share of its picture's width from the left edge.
async function shareFromLeft(piece: Locator, picture: Locator): Promise<number> {
  const box = await piece.boundingBox();
  const pictureBox = await picture.boundingBox();
  if (box === null || pictureBox === null) throw new Error('The picture is not on the page');
  return (box.x + box.width / 2 - pictureBox.x) / pictureBox.width;
}

test('split a ruler in Rhythm maker, play it, save it as a drum machine, and undo it in one step', async ({
  page,
}) => {
  const tool = await openTool(page, 'Rhythm maker');
  const blocksBefore = await workspaceBlocks(page).count();

  await tool.getByRole('button', { name: 'snare drum, piece 1, 1' }).click();
  await expect(tool.getByRole('button', { name: 'snare drum, piece 2, 1/2' })).toBeVisible();
  await tool.getByRole('button', { name: 'Play all' }).click();
  await expect(tool.locator('[data-state="playing"]').first()).toBeVisible();
  await tool.getByRole('button', { name: 'Stop', exact: true }).click();
  await expect(tool.getByRole('button', { name: 'Play all' })).toBeVisible();

  await tool.getByRole('button', { name: 'More actions' }).click();
  await tool.getByRole('menuitem', { name: 'Save drum machine' }).click();
  await expect(workspaceBlocks(page)).toHaveCount(blocksBefore + DRUM_MACHINE_BLOCKS);
  await tool.press('Control+z');
  await expect(workspaceBlocks(page)).toHaveCount(blocksBefore);
});

test('in Circle view a click or the keyboard splits a ruler on its ring, and Rows shows the same split', async ({
  page,
}) => {
  const tool = await openTool(page, 'Rhythm maker');
  await tool.getByRole('button', { name: 'Circle view' }).click();

  await clickRingTop(tool.getByRole('button', { name: 'kick drum, piece 1, 1' }));
  await tool.getByRole('button', { name: 'kick drum, piece 2, 1/2' }).focus();
  await page.keyboard.press('Enter');
  await expect(tool.getByRole('button', { name: 'kick drum, piece 3, 1/4' })).toBeVisible();
  await tool.getByRole('button', { name: 'Rows', exact: true }).click();

  await expect(tool.getByRole('button', { name: /^kick drum, piece/ })).toHaveText([
    '1/2',
    '1/4',
    '1/4',
  ]);
});

test('in Arabic too, a ruler runs left to right and its ring goes clockwise', async ({ page }) => {
  await openPhraseAndRhythm(page);
  await chooseLanguage(page, 'ar');
  const rhythm = await openFromBlock(page, 'r1', 'صانع الإيقاع');
  await rhythm.getByRole('button', { name: 'عرض دائري' }).click();
  const arcs = rhythm.locator('.rhythm-maker-arc');

  await clickRingTop(arcs.first());

  await expect(arcs).toHaveCount(2);
  const circle = rhythm.locator('.rhythm-maker-circle svg');
  expect(await shareFromLeft(arcs.first(), circle)).toBeGreaterThan(0.5);
  await rhythm.getByRole('button', { name: 'صفوف' }).click();
  const ruler = rhythm.locator('.rhythm-maker-pieces').first();
  expect(await shareFromLeft(ruler.locator('button').first(), ruler)).toBeLessThan(0.5);
});

for (const theme of ['Light', 'Dark']) {
  test(`Zero serious accessibility failures in the Rhythm maker's circle view (${theme})`, async ({
    page,
  }) => {
    await openPhraseAndRhythm(page);
    await chooseTheme(page, theme);
    const rhythm = await openFromBlock(page, 'r1', 'Rhythm maker');
    await rhythm.getByRole('button', { name: 'Circle view' }).click();
    await expect(rhythm.getByRole('group', { name: /^Rulers as rings/ })).toBeVisible();

    expect(await seriousFailures(page)).toEqual([]);
  });
}

for (const phone of PHONES) {
  test(`on an ${phone.name} phone the Rhythm maker is a sheet whose rulers split by touch`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: phone.width, height: phone.height });
    const tool = await openTool(page, 'Rhythm maker');
    const box = await tool.boundingBox();
    expect(box?.width).toBe(phone.width);

    await tool.getByRole('button', { name: 'kick drum, piece 1, 1' }).click();

    await expect(tool.getByRole('button', { name: 'kick drum, piece 2, 1/2' })).toBeVisible();
  });

  test(`on an ${phone.name} phone the Rhythm maker's circle fits the sheet and splits by touch`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: phone.width, height: phone.height });
    const tool = await openTool(page, 'Rhythm maker');
    await tool.getByRole('button', { name: 'Circle view' }).click();

    await clickRingTop(tool.getByRole('button', { name: 'snare drum, piece 1, 1' }));

    await expect(tool.getByRole('button', { name: 'snare drum, piece 2, 1/2' })).toBeVisible();
    expect(await sidewaysOverflow(page)).toBe(0);
  });
}

test('a rhythm tapped with Space against the click goes into the ruler, and a drag then moves the end of its last piece', async ({
  page,
}) => {
  const tool = await openTool(page, 'Rhythm maker');
  await tool.getByRole('button', { name: 'Tap', exact: true }).click();
  await tool.getByRole('button', { name: 'Start tapping' }).click();
  await expect(tool.getByRole('button', { name: 'Tap here' })).toBeVisible();

  await page.keyboard.press(' ');
  await page.keyboard.press('Enter');

  // The untouched ruler is one whole-note piece.
  await expect(
    tool.getByRole('button', { name: 'snare drum, piece 1, 1', exact: true }),
  ).toHaveCount(0);
  const lastPiece = tool.getByRole('button', { name: /^snare drum, piece/ }).last();
  const before = await lastPiece.innerText();
  await tool.getByRole('button', { name: 'Resize' }).click();
  const box = await lastPiece.boundingBox();
  if (box === null) throw new Error('The piece is not on the page');
  await page.mouse.move(box.x + box.width - 4, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width + 80, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();

  await expect(lastPiece).not.toHaveText(before);
});

for (const phone of PHONES) {
  test(`Undo and the more button stay on the row of Play all on an ${phone.name} screen`, async ({
    page,
  }) => {
    await page.setViewportSize(phone);
    const tool = await openTool(page, 'Rhythm maker');
    const topOf = async (name: string) =>
      (await tool.getByRole('button', { name }).boundingBox())?.y ?? 0;

    // The window slides up as it opens, so wait until the buttons stand still.
    for (const name of ['Undo', 'More actions']) {
      await expect.poll(async () => (await topOf(name)) - (await topOf('Play all'))).toBe(0);
    }
  });
}

test('a short piece shows its whole length on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const tool = await openTool(page, 'Rhythm maker');
  await tool.getByRole('spinbutton', { name: 'Parts' }).fill('16');
  await tool.locator('.rhythm-maker-piece').first().click();

  const piece = tool.locator('.rhythm-maker-piece').first();
  const label = piece.getByText('1/16', { exact: true });

  const pieceBox = await piece.boundingBox();
  const labelBox = await label.boundingBox();
  expect(labelBox?.width).toBeLessThanOrEqual(pieceBox?.width ?? 0);
  expect(labelBox?.y).toBeCloseTo(pieceBox?.y ?? 0, -1);
});
