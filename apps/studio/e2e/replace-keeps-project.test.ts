import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { home, openApp, pickPreset, waitForStillPage } from './app-page';
import { openExample } from './open-project-page';
import { paletteBlock } from './palette-page';
import { middleOf, mouseDrag } from './pointer-page';
import { chooseFromProjectMenu, projectMenu, projectMenuButton } from './project-menu-page';
import { turnOnPlugins } from './settings-page';
import { inWorkspace } from './workspace-page';

const EXAMPLE = 'Turtle Graphics forward';

async function addRepeatBlock(page: Page): Promise<void> {
  await mouseDrag(
    page,
    await middleOf(paletteBlock(page, 'repeat 4')),
    await inWorkspace(page, { x: 200, y: 160 }),
  );
}

async function renameProject(page: Page, title: string): Promise<void> {
  await projectMenuButton(page).click();
  await projectMenu(page).getByRole('textbox', { name: 'Project name' }).fill(title);
  await page.keyboard.press('Enter');
}

// Names the open project, then makes a new one, so each is stored.
async function makeNamedProject(page: Page, title: string): Promise<void> {
  await renameProject(page, title);
  await chooseFromProjectMenu(page, 'New');
}

test('Replace with an example keeps one project in My Projects, and a save point keeps the old blocks', async ({
  page,
}) => {
  await openApp(page);
  await turnOnPlugins(page, ['Save points']);
  await addRepeatBlock(page);

  await openExample(page, EXAMPLE);

  await chooseFromProjectMenu(page, 'Open…');
  const myProjects = page.getByRole('dialog', { name: 'My Projects' });
  await expect(myProjects.getByRole('listitem')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(myProjects).toHaveCount(0);
  await chooseFromProjectMenu(page, 'Save points…');
  const savePoints = page.getByRole('dialog', { name: 'Save points' });
  await expect(
    savePoints.getByRole('listitem').filter({ hasText: `Before opening ${EXAMPLE}` }),
  ).toBeVisible();
});

test('Replace without the Save points plugin keeps the old project in Recently deleted', async ({
  page,
}) => {
  await openApp(page);
  await pickPreset(page, 'Art');
  await addRepeatBlock(page);
  await renameProject(page, 'Wind');

  await openExample(page, EXAMPLE);

  await chooseFromProjectMenu(page, 'Open…');
  await page.getByText('Recently deleted', { exact: true }).click();
  await expect(page.getByRole('button', { name: 'Restore Wind' })).toBeVisible();
});

test("Home's Find a project keeps only the cards that match, once there are more than six", async ({
  page,
}) => {
  await openApp(page);
  for (const title of ['Rain', 'Wind', 'Sea', 'Sun', 'Moon', 'Star', 'Snow']) {
    await makeNamedProject(page, title);
  }
  await page.getByRole('button', { name: 'Home', exact: true }).click();

  await home(page).getByRole('searchbox', { name: 'Find a project' }).fill('sn');

  await expect(home(page).getByRole('button', { name: /^Snow/ })).toBeVisible();
  await expect(home(page).getByRole('button', { name: /^Rain/ })).toHaveCount(0);
});

test("the More button of a row in My Projects doesn't move the list, and its menu merges the project", async ({
  page,
}) => {
  await openApp(page);
  await addRepeatBlock(page);
  await makeNamedProject(page, 'Rain');
  await chooseFromProjectMenu(page, 'Open…');
  const row = page.getByRole('listitem').filter({ hasText: 'Rain' });
  await expect(row).toBeVisible();
  await waitForStillPage(page);
  const before = await row.boundingBox();

  await row.getByRole('button', { name: 'More for Rain' }).click();
  expect(await row.boundingBox()).toEqual(before);
  await page.getByRole('menuitem', { name: 'Merge into this project' }).click();

  await expect(
    page.getByRole('treeitem', { name: 'repeat 4, holder, 1 mouth, block 1 of 1' }),
  ).toBeVisible();
});
