import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openApp, pickPreset, workspace } from './app-page';
import { openTestProject } from './stage-page';

// Opens a project that plays G4 then C3 in D major, opens its Live score and plays it, so a grand staff shows.
async function playIntoLiveScore(page: Page): Promise<Locator> {
  await openApp(page);
  await pickPreset(page, 'Music');
  await openTestProject(page, 'live-score.json');
  // The Music preset has no Live score, so the project offers to turn it on.
  const offer = page.getByRole('alertdialog', { name: 'Turn on plugins?' });
  await offer.getByRole('button', { name: 'Turn on' }).click();
  await workspace(page)
    .locator('[data-block="ls"]')
    .click({ position: { x: 30, y: 12 } });
  const tool = page.getByRole('dialog', { name: 'Live score' });
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(tool.locator('[data-clef="bass"]')).toBeVisible();
  return tool;
}

// The y of each line in the clef's name cell, top to bottom: the treble staff's five, then the bass staff's.
async function lineYs(tool: Locator): Promise<number[]> {
  const lines = tool.locator('[data-staff="pitch"] .live-score-clef line.live-score-line');
  const boxes = await lines.evaluateAll((found) =>
    found.map((line) => line.getBoundingClientRect().top),
  );
  return boxes.sort((above, below) => above - below);
}

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (box === null) throw new Error('Not drawn');
  return { top: box.y, bottom: box.y + box.height, height: box.height };
}

test('the treble clef spans its staff, from below the bottom line to above the top line', async ({
  page,
}) => {
  const tool = await playIntoLiveScore(page);
  const [top = 0, , , , bottom = 0] = await lineYs(tool);
  const space = (bottom - top) / 4;

  const clef = await boxOf(tool.locator('[data-clef="treble"]'));

  expect(clef.top).toBeLessThan(top - space);
  expect(clef.bottom).toBeGreaterThan(bottom + space);
  expect(clef.height / space).toBeGreaterThan(6.5);
  expect(clef.height / space).toBeLessThan(7.5);
});

test('the bass clef starts at its top line and its dots sit either side of the F line', async ({
  page,
}) => {
  const tool = await playIntoLiveScore(page);
  const ys = await lineYs(tool);
  const [bassTop = 0, fLine = 0, , , bassBottom = 0] = ys.slice(5);
  const space = (bassBottom - bassTop) / 4;

  const clef = await boxOf(tool.locator('[data-clef="bass"]'));
  const dots = await tool.locator('[data-clef="bass"] circle').evaluateAll((found) =>
    found.map((dot) => {
      const box = dot.getBoundingClientRect();
      return box.top + box.height / 2;
    }),
  );

  expect(Math.abs(clef.top - bassTop)).toBeLessThan(space / 2);
  expect(clef.bottom).toBeGreaterThan(fLine + 2 * space);
  expect(dots.map((dot) => Math.round(dot - fLine))).toEqual([
    Math.round(-space / 2),
    Math.round(space / 2),
  ]);
});

test("the key signature's sharps sit on F5 and C5", async ({ page }) => {
  const tool = await playIntoLiveScore(page);
  const [f5 = 0, , , , e4 = 0] = await lineYs(tool);
  const space = (e4 - f5) / 4;
  const c5 = f5 + 1.5 * space;

  const sharps = tool.locator('[data-staff="pitch"] .live-score-sign[data-alter="1"]');
  const middles = await sharps.evaluateAll((found) =>
    found.map((sharp) => {
      const box = sharp.getBoundingClientRect();
      return box.top + box.height / 2;
    }),
  );

  expect(Math.abs((middles[0] ?? 0) - f5)).toBeLessThan(space / 4);
  expect(Math.abs((middles[1] ?? 0) - c5)).toBeLessThan(space / 4);
});
