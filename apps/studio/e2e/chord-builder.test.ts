import { expect, test } from '@playwright/test';
import { openApp, pickPreset, workspace, workspaceBlocks } from './app-page';
import { seriousFailures } from './axe-page';
import { openTestProject } from './stage-page';

test('a Chord builder block opens its bars; placed chords are made into a stack of notes', async ({
  page,
}) => {
  await openApp(page);
  await pickPreset(page, 'Music');
  await openTestProject(page, 'chord-builder.json');
  await page
    .getByRole('alertdialog', { name: 'Turn on plugins?' })
    .getByRole('button', { name: 'Turn on' })
    .click();
  const toolBlock = workspace(page).locator('[data-block="c1"]');
  await expect(toolBlock).toHaveAttribute('aria-label', /^chord builder/);
  await toolBlock.click({ position: { x: 30, y: 12 } });
  const tool = page.getByRole('dialog', { name: 'Chord builder' });
  await expect(tool.getByRole('combobox', { name: 'Key' })).toHaveValue('major G');
  expect(await seriousFailures(page)).toEqual([]);

  await tool.getByRole('button', { name: 'Bar 1, beat 1: empty' }).click();
  await tool.getByRole('group', { name: 'Chord to place' }).getByText('V7').click();
  await tool.getByRole('button', { name: 'Bar 1, beat 3: empty' }).click();
  const blocksBefore = await workspaceBlocks(page).count();
  await tool.getByRole('button', { name: 'Make blocks' }).click();

  // set-key, set-meter, then 4 notes: I (3 pitches), a rest, V7 (4 pitches), a rest.
  await expect(workspaceBlocks(page)).toHaveCount(blocksBefore + 1 + 1 + 4 + 3 + 1 + 4 + 1);
});
