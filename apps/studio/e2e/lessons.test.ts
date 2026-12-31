import { expect, test } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { turnOnPlugins } from './settings-page';
import { showTool } from './tool-page';
import { workspace } from './workspace-page';

test('a lesson whose plugins are off turns them on, then opens its blocks', async ({ page }) => {
  await openApp(page);
  await pickPreset(page, 'Art');
  await turnOnPlugins(page, ['Lessons']);
  const tool = await showTool(page, 'Lessons');
  await tool.getByRole('button', { name: /The Pulse Lighthouse/ }).click();
  await expect(tool.getByRole('status')).toContainText('Drums, Music');

  await tool.getByRole('button', { name: 'Turn on' }).click();

  await expect(tool.getByRole('button', { name: 'Check my work' })).toBeVisible();
  await expect(workspace(page).getByRole('treeitem', { name: /^drum/ })).toBeVisible();
});
