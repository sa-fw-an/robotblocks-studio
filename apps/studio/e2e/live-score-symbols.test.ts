import { expect, test } from '@playwright/test';
import type { Locator } from '@playwright/test';
import { playIntoLiveScore } from './live-score-page';
import { boxOf } from './pointer-page';

// The y of each line in the clef's name cell, top to bottom: the treble staff's five, then the bass staff's.
async function lineYs(tool: Locator): Promise<number[]> {
  const lines = tool.locator('[data-staff="pitch"] .live-score-clef line.live-score-line');
  const boxes = await lines.evaluateAll((found) =>
    found.map((line) => line.getBoundingClientRect().top),
  );
  return boxes.sort((above, below) => above - below);
}

async function checkTrebleClef(tool: Locator): Promise<void> {
  const [top = 0, , , , bottom = 0] = await lineYs(tool);
  const space = (bottom - top) / 4;
  const clef = await boxOf(tool.locator('[data-clef="treble"]'));
  expect(clef.y).toBeLessThan(top - space);
  expect(clef.y + clef.height).toBeGreaterThan(bottom + space);
  expect(clef.height / space).toBeGreaterThan(6.5);
  expect(clef.height / space).toBeLessThan(7.5);
}

// The middle of each sign found, top edge to bottom edge.
function middlesOf(signs: Locator): Promise<number[]> {
  return signs.evaluateAll((found) =>
    found.map((sign) => {
      const box = sign.getBoundingClientRect();
      return box.top + box.height / 2;
    }),
  );
}

async function checkBassClef(tool: Locator): Promise<void> {
  const [bassTop = 0, fLine = 0, , , bassBottom = 0] = (await lineYs(tool)).slice(5);
  const space = (bassBottom - bassTop) / 4;
  const clef = await boxOf(tool.locator('[data-clef="bass"]'));
  const dots = await middlesOf(tool.locator('[data-clef="bass"] circle'));
  expect(Math.abs(clef.y - bassTop)).toBeLessThan(space / 2);
  expect(clef.y + clef.height).toBeGreaterThan(fLine + 2 * space);
  expect(dots.map((dot) => Math.round(dot - fLine))).toEqual([
    Math.round(-space / 2),
    Math.round(space / 2),
  ]);
}

async function checkSharps(tool: Locator): Promise<void> {
  const [f5 = 0, , , , e4 = 0] = await lineYs(tool);
  const space = (e4 - f5) / 4;
  const c5 = f5 + 1.5 * space;
  const sharps = tool.locator('[data-staff="pitch"] .live-score-sign[data-alter="1"]');
  const [first = 0, second = 0] = await middlesOf(sharps);
  expect(Math.abs(first - f5)).toBeLessThan(space / 4);
  expect(Math.abs(second - c5)).toBeLessThan(space / 4);
}

test('the clefs and the key’s sharps sit on the right lines of the staff', async ({ page }) => {
  const tool = await playIntoLiveScore(page);
  await test.step('the treble clef spans its staff', () => checkTrebleClef(tool));
  await test.step('the bass clef’s dots are either side of the F line', () => checkBassClef(tool));
  await test.step('the sharps are on F5 and C5', () => checkSharps(tool));
});

test('a grand staff, separate or condensed, parts its two staves by two staff heights and braces them', async ({
  page,
}) => {
  const tool = await playIntoLiveScore(page);
  // Following the playhead to the end must not hide the tempo mark under the staff names.
  await expect(page.getByRole('contentinfo', { name: 'Status' })).toContainText('Stopped');

  for (const view of ['Separate parts', 'Condensed']) {
    await tool.getByRole('button', { name: view }).click();
    const ys = await lineYs(tool);
    const staffTall = (ys[4] ?? 0) - (ys[0] ?? 0);
    expect((ys[5] ?? 0) - (ys[4] ?? 0)).toBeCloseTo(2 * staffTall, 0);
    await expect(tool.locator('[data-staff="pitch"] .live-score-brace')).toBeVisible();
    const tempo = await boxOf(tool.locator('[data-staff="pitch"] .live-score-tempo'));
    const names = await boxOf(tool.locator('[data-staff="pitch"] .live-score-name'));
    expect(tempo.x).toBeGreaterThanOrEqual(names.x + names.width);
  }
});
