import { expect, test } from '@playwright/test';
import type { Locator } from '@playwright/test';
import { chooseLanguage, chooseTheme, workspaceBlocks } from './app-page';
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

// Where the middle of an arc is, as a share of the circle's width from its left edge.
async function shareFromLeft(arc: Locator, circle: Locator): Promise<number> {
  const arcBox = await arc.boundingBox();
  const circleBox = await circle.boundingBox();
  if (arcBox === null || circleBox === null) throw new Error('The circle is not on the page');
  return (arcBox.x + arcBox.width / 2 - circleBox.x) / circleBox.width;
}

test('split a ruler in Rhythm Maker, play it, save it as a drum machine, and undo it in one step', async ({
  page,
}) => {
  const tool = await openTool(page, 'Rhythm Maker');
  const blocksBefore = await workspaceBlocks(page).count();

  await tool.getByRole('button', { name: 'snare, piece 1, 1' }).click();
  await expect(tool.getByRole('button', { name: 'snare, piece 2, 1/2' })).toBeVisible();
  await tool.getByRole('button', { name: 'Play all' }).click();
  await expect(tool.locator('[data-state="playing"]').first()).toBeVisible();
  await tool.getByRole('button', { name: 'Stop', exact: true }).click();
  await expect(tool.getByRole('button', { name: 'Play all' })).toBeVisible();

  await tool.getByRole('button', { name: 'Save drum machine' }).click();
  await expect(workspaceBlocks(page)).toHaveCount(blocksBefore + DRUM_MACHINE_BLOCKS);
  await tool.press('Control+z');
  await expect(workspaceBlocks(page)).toHaveCount(blocksBefore);
});

test('in Circle view a click or the keyboard splits a ruler on its ring, and the rows show the same split', async ({
  page,
}) => {
  const tool = await openTool(page, 'Rhythm Maker');
  await tool.getByRole('button', { name: 'Circle view' }).click();

  await clickRingTop(tool.getByRole('button', { name: 'kick, piece 1, 1' }));
  await tool.getByRole('button', { name: 'kick, piece 2, 1/2' }).focus();
  await page.keyboard.press('Enter');
  await expect(tool.getByRole('button', { name: 'kick, piece 3, 1/4' })).toBeVisible();
  await tool.getByRole('button', { name: 'Circle view' }).click();

  await expect(tool.getByRole('button', { name: /^kick, piece/ })).toHaveText([
    '1/2',
    '1/4',
    '1/4',
  ]);
});

test('right to left, the circle goes round the other way: the first half of a ruler is on the left', async ({
  page,
}) => {
  await openPhraseAndRhythm(page);
  await chooseLanguage(page, 'ar');
  const rhythm = await openFromBlock(page, 'r1', 'صانع الإيقاع');
  await rhythm.getByRole('button', { name: 'عرض دائري' }).click();
  const arcs = rhythm.locator('.rhythm-maker-arc');

  await clickRingTop(arcs.first());

  await expect(arcs).toHaveCount(2);
  const circle = rhythm.locator('.rhythm-maker-circle svg');
  expect(await shareFromLeft(arcs.first(), circle)).toBeLessThan(0.5);
});

for (const theme of ['Light', 'Dark']) {
  test(`Zero serious accessibility failures in the Rhythm Maker's circle view (${theme})`, async ({
    page,
  }) => {
    await openPhraseAndRhythm(page);
    await chooseTheme(page, theme);
    const rhythm = await openFromBlock(page, 'r1', 'Rhythm Maker');
    await rhythm.getByRole('button', { name: 'Circle view' }).click();
    await expect(rhythm.getByRole('group', { name: /^Rulers as rings/ })).toBeVisible();

    expect(await seriousFailures(page)).toEqual([]);
  });
}

for (const phone of PHONES) {
  test(`on an ${phone.name} phone the Rhythm Maker is a sheet whose rulers split by touch`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: phone.width, height: phone.height });
    const tool = await openTool(page, 'Rhythm Maker');
    const box = await tool.boundingBox();
    expect(box?.width).toBe(phone.width);

    await tool.getByRole('button', { name: 'kick, piece 1, 1' }).click();

    await expect(tool.getByRole('button', { name: 'kick, piece 2, 1/2' })).toBeVisible();
  });

  test(`on an ${phone.name} phone the Rhythm Maker's circle fits the sheet and splits by touch`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: phone.width, height: phone.height });
    const tool = await openTool(page, 'Rhythm Maker');
    await tool.getByRole('button', { name: 'Circle view' }).click();

    await clickRingTop(tool.getByRole('button', { name: 'snare, piece 1, 1' }));

    await expect(tool.getByRole('button', { name: 'snare, piece 2, 1/2' })).toBeVisible();
    expect(await sidewaysOverflow(page)).toBe(0);
  });
}
