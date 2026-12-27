import { expect, test } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { openExample } from './open-project-page';
import { countDrawnPixels } from './stage-page';

test('the turtles of Dancing sun draw as it plays, and Stop keeps the picture', async ({
  page,
}) => {
  await openApp(page);
  await pickPreset(page, 'Studio');
  await openExample(page, 'Dancing sun');
  expect(await countDrawnPixels(page)).toBe(0);

  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect.poll(() => countDrawnPixels(page)).toBeGreaterThan(0);
  const early = await countDrawnPixels(page);
  await expect.poll(() => countDrawnPixels(page)).toBeGreaterThan(early * 2);
  await page.getByRole('button', { name: 'Stop', exact: true }).click();

  expect(await countDrawnPixels(page)).toBeGreaterThan(early);
});
