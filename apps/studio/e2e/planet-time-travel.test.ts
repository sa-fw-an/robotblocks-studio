import { expect, test } from '@playwright/test';
import { notification } from './notification-page';
import {
  fakePlanet,
  openPlanetMenu,
  openWithPlanet,
  planetPage,
  signInWhenAsked,
  trackProject,
} from './planet-page';

const COMMITS = [
  { sha: 's2', commit: { message: 'Bigger square', author: { date: '2026-12-02T10:00:00Z' } } },
  {
    sha: 's1',
    commit: { message: 'Add projectData.json', author: { date: '2026-12-01T10:00:00Z' } },
  },
];

test('Time travel lists the saved moments, and Save this moment adds one with its message', async ({
  page,
}) => {
  const calls = await fakePlanet(page, {
    '/create': { success: true, repository: 'Square-spiral' },
    '/edit': { message: 'Project updated successfully' },
    '/commitHistory': COMMITS,
  });
  await openWithPlanet(page);
  await trackProject(page, 'Square spiral');
  await signInWhenAsked(page);

  let menu = await openPlanetMenu(page);
  await menu.getByRole('menuitem', { name: 'Save this moment…' }).click();
  const moment = page.getByRole('dialog', { name: 'Save this moment' });
  await moment.getByRole('textbox', { name: 'What did you change?' }).fill('Bigger square');
  await moment.getByRole('button', { name: 'Save moment' }).click();
  await expect(notification(page, 'Moment saved. It is in Time travel.')).toBeVisible();
  expect(calls.find((call) => call.path === '/edit')).toMatchObject({
    method: 'PUT',
    body: { repoName: 'Square-spiral', commitMessage: 'Bigger square' },
  });

  menu = await openPlanetMenu(page);
  await menu.getByRole('menuitem', { name: 'Time travel' }).click();
  const travel = (await planetPage(page)).getByRole('complementary', { name: 'Time travel' });
  await expect(travel.getByText('Bigger square')).toBeVisible();
  await expect(travel.getByText('Where it started')).toBeVisible();
  await expect(travel.getByText('You are here')).toBeVisible();
});
