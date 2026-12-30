import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { addressHash } from './app-page';
import {
  explorePlanet,
  fakePlanet,
  openRainSong,
  openWithPlanet,
  trackProject,
} from './planet-page';
import { workspace, workspaceBlocks } from './workspace-page';

const FRERE_JACQUES = new URL('../examples/frere-jacques.json', import.meta.url);

test('a project opened from Planet ends at its own address, and Back returns to Planet', async ({
  page,
}) => {
  const save = readFileSync(FRERE_JACQUES).toString('base64');
  await fakePlanet(page, { '/getProjectData': { content: save } });
  await openWithPlanet(page);
  const planet = await explorePlanet(page);

  await openRainSong(page, planet);

  await expect(planet).toHaveCount(0);
  await expect(workspaceBlocks(page)).not.toHaveCount(0);
  expect(addressHash(page)).toMatch(/^#project\/.+/);
  await page.goBack();
  await expect(planet).toBeVisible();
});

test('Back from a project up close shows the list again, and a second Back leaves Planet', async ({
  page,
}) => {
  await fakePlanet(page);
  await openWithPlanet(page);
  const planet = await explorePlanet(page);
  await planet.getByRole('button', { name: /Rain song/ }).click();
  const project = page.getByRole('dialog', { name: 'Rain song' });
  await project.getByRole('button', { name: 'All projects' }).click();
  await expect(project).toHaveCount(0);
  await planet.getByRole('button', { name: /Rain song/ }).click();
  await expect(project).toBeVisible();

  await page.goBack();

  await expect(project).toHaveCount(0);
  await expect(planet).toBeVisible();
  await page.goBack();
  await expect(planet).toHaveCount(0);
});

test('with Sign in open over Track my project, each Back closes one and stays in the project', async ({
  page,
}) => {
  await fakePlanet(page);
  await openWithPlanet(page);
  const project = addressHash(page);
  await trackProject(page, 'Rain song');
  const track = page.getByRole('dialog', { name: 'Track my project' });
  const signIn = page.getByRole('dialog', { name: 'Sign in to Planet' });
  await expect(signIn).toBeVisible();

  await page.goBack();

  await expect(signIn).toHaveCount(0);
  await expect(track.getByRole('textbox', { name: 'Name' })).toHaveValue('Rain song');
  await page.goBack();
  await expect(track).toHaveCount(0);
  await expect(workspace(page)).toBeVisible();
  expect(addressHash(page)).toBe(project);
});
