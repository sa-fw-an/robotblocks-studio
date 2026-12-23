import { expect, test } from '@playwright/test';
import type { Browser, Locator, Page } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { paletteBlock } from './palette-page';
import { setServerAddress } from './settings-page';
import { workspace, workspaceBlocks } from './workspace-page';

// The server Playwright starts beside the app, with live rooms on.
const ROOMS_SERVER = 'http://localhost:4175';

function roomTool(page: Page): Locator {
  return page.getByRole('dialog', { name: 'Live room' });
}

async function openAppWithRooms(browser: Browser): Promise<Page> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await openApp(page);
  await pickPreset(page, 'Studio');
  await setServerAddress(page, ROOMS_SERVER);
  return page;
}

async function undo(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
}

async function makeRoom(page: Page, name: string): Promise<string> {
  await page.getByRole('button', { name: 'Live room', exact: true }).click();
  const tool = roomTool(page);
  await tool.getByLabel('Your name').fill(name);
  await tool.getByRole('button', { name: 'Make a room' }).click();
  return tool.getByLabel('Link to this room').inputValue();
}

async function joinRoom(page: Page, link: string, name: string): Promise<void> {
  await page.goto(link);
  const tool = roomTool(page);
  await tool.getByLabel('Your name').fill(name);
  await tool.getByRole('button', { name: 'Join the room' }).click();
  await expect(tool.getByRole('listitem')).toHaveCount(2);
}

test('two people edit one project, each in their own browser', async ({ browser }) => {
  const [ana, ben] = [await openAppWithRooms(browser), await openAppWithRooms(browser)];
  const link = await makeRoom(ana, 'Ana');
  await joinRoom(ben, link, 'Ben');
  await expect(roomTool(ana).getByRole('listitem').filter({ hasText: 'Ben' })).toBeVisible();

  await paletteBlock(ana, 'repeat 4').click();
  await expect(workspaceBlocks(ben)).toHaveCount(1);
  await paletteBlock(ben, 'forever').click();
  await expect(workspaceBlocks(ana)).toHaveCount(2);

  const showBlock = { name: 'Show the block Ben changed last' };
  await expect(roomTool(ana).getByRole('button', showBlock)).toBeVisible();

  await undo(ana);
  await expect(workspaceBlocks(ben)).toHaveCount(1);
  await expect(workspace(ben).getByRole('treeitem', { name: /^forever/ })).toBeVisible();
});

test('a reload goes back to the room', async ({ browser }) => {
  const ana = await openAppWithRooms(browser);
  await makeRoom(ana, 'Ana');
  await ana.reload();
  await ana.getByRole('button', { name: 'Live room', exact: true }).click();

  await expect(roomTool(ana).getByRole('listitem')).toHaveText([/Ana/]);
});
