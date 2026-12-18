import { expect, test } from '@playwright/test';
import { fakePlanet, openPlanetMenu, openWithPlanet } from './planet-page';

test('How it works shows the first time Planet opens, steps from Track my project to Remix, and then stays shut', async ({
  page,
}) => {
  await fakePlanet(page);
  await openWithPlanet(page);
  let menu = await openPlanetMenu(page);
  await menu.getByRole('menuitem', { name: 'Explore Planet' }).click();

  const tutorial = page.getByRole('dialog', { name: 'How Planet works' });
  await expect(tutorial.getByRole('heading', { name: 'Track my project' })).toBeVisible();
  for (const step of ['Save this moment', 'Time travel', 'Remix from Planet']) {
    await tutorial.getByRole('button', { name: 'Next' }).click();
    await expect(tutorial.getByRole('heading', { name: step })).toBeVisible();
  }
  await tutorial.getByRole('button', { name: 'Done' }).click();
  await expect(tutorial).toHaveCount(0);

  await page.getByRole('button', { name: 'Back to my project' }).click();
  menu = await openPlanetMenu(page);
  await menu.getByRole('menuitem', { name: 'Explore Planet' }).click();
  await expect(page.getByRole('dialog', { name: 'Planet' })).toBeVisible();
  await expect(tutorial).toHaveCount(0);
});
