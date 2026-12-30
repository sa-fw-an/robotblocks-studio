import { expect, test } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { readsLeftToRight } from './letter-order';
import { workspace, workspaceBlocks } from './workspace-page';
import { openToolsList } from './tool-page';
import { dropdown } from './dropdown-page';
import { seriousFailures } from './axe-page';
import { openTestProject } from './stage-page';
import { acceptTurnOnPlugins, chooseLanguage, turnOnPlugins } from './settings-page';

test('a Chord builder block opens its bars; placed chords are made into a stack of notes', async ({
  page,
}) => {
  await openApp(page);
  await pickPreset(page, 'Music');
  await openTestProject(page, 'chord-builder.json');
  await acceptTurnOnPlugins(page);
  const toolBlock = workspace(page).locator('[data-block="c1"]');
  await expect(toolBlock).toHaveAttribute('aria-label', /^chord builder/);
  await toolBlock.click({ position: { x: 30, y: 12 } });
  const tool = page.getByRole('dialog', { name: 'Chord builder' });
  // The dropdown's button holds its hidden label too, so its name is checked, as a screen reader says it.
  await expect(dropdown(tool, 'Key')).toHaveAccessibleName('Key G major');
  expect(await seriousFailures(page)).toEqual([]);

  await tool.getByRole('button', { name: 'Bar 1, beat 1: empty' }).click();
  await tool.getByRole('group', { name: 'Chord to place' }).getByText('V7').click();
  await tool.getByRole('button', { name: 'Bar 1, beat 3: empty' }).click();
  const blocksBefore = await workspaceBlocks(page).count();
  await tool.getByRole('button', { name: 'Make blocks' }).click();

  // set-key, set-meter, then 4 notes: I (3 pitches), a rest, V7 (4 pitches), a rest.
  await expect(workspaceBlocks(page)).toHaveCount(blocksBefore + 1 + 1 + 4 + 3 + 1 + 4 + 1);
});

test('a chord like vii° keeps its sign at its end in Arabic', async ({ page }) => {
  await openApp(page);
  await pickPreset(page, 'Music');
  await turnOnPlugins(page, ['Chord builder']);
  await openToolsList(page);
  await chooseLanguage(page, 'ar');
  await page.getByRole('button', { name: /^باني الكوردات/ }).click();

  expect(await readsLeftToRight(page.getByRole('button', { name: 'vii°', exact: true }))).toBe(
    true,
  );
});
