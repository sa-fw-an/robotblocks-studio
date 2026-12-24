import { expect, test } from '@playwright/test';
import type { Browser, Locator, Page } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { paletteBlock } from './palette-page';
import { bodyOf, boxOf } from './pointer-page';
import { chooseFromProjectMenu } from './project-menu-page';
import { setServerAddress } from './server-page';
import { inWorkspace, workspace, workspaceBlocks } from './workspace-page';

// The server Playwright starts beside the app, with live rooms on.
const ROOMS_SERVER = 'http://localhost:4175';

function roomTool(page: Page): Locator {
  return page.getByRole('dialog', { name: 'Live room' });
}

async function openAppWithRooms(browser: Browser): Promise<Page> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await setServerAddress(page, ROOMS_SERVER);
  await openApp(page);
  await pickPreset(page, 'Studio');
  return page;
}

async function undo(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
}

type Entry = { whoCanJoin?: string; password?: string };

async function makeRoom(page: Page, name: string, entry: Entry = {}): Promise<string> {
  await page.getByRole('button', { name: 'Live room', exact: true }).click();
  const tool = roomTool(page);
  await tool.getByLabel('Your name').fill(name);
  const { whoCanJoin, password } = entry;
  if (whoCanJoin !== undefined) await tool.getByRole('button', { name: whoCanJoin }).click();
  if (password !== undefined) await tool.getByLabel('New password').fill(password);
  await tool.getByRole('button', { name: 'Make a room' }).click();
  return tool.getByLabel('Link to this room').inputValue();
}

async function askToJoin(page: Page, link: string, name: string): Promise<void> {
  await page.goto(link);
  const tool = roomTool(page);
  await tool.getByLabel('Your name').fill(name);
  await tool.getByRole('button', { name: 'Join the room' }).click();
}

async function joinRoom(page: Page, link: string, name: string): Promise<void> {
  await askToJoin(page, link, name);
  await expect(roomTool(page).getByRole('listitem')).toHaveCount(2);
}

async function closeTool(page: Page): Promise<void> {
  await roomTool(page)
    .getByRole('button', { name: /^Close/ })
    .click();
}

async function makeSavePoint(page: Page, name: string): Promise<void> {
  await chooseFromProjectMenu(page, 'Save points…');
  await page.getByRole('button', { name: 'Make a save point' }).click();
  const box = page.getByRole('dialog', { name: 'Make a save point' });
  await box.getByRole('textbox').fill(name);
  await box.getByRole('button', { name: 'Save' }).click();
  await expect(box).toHaveCount(0);
}

// Its number goes from 4 to 9, which the save point never needed to touch.
async function changeFirstBlock(page: Page): Promise<void> {
  await workspace(page).getByRole('button', { name: 'times: 4' }).click();
  const picker = page.getByRole('dialog', { name: 'times' });
  await picker.getByRole('textbox').fill('9');
  await picker.getByRole('button', { name: 'OK' }).click();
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

  const showBlock = { name: 'Show block: Ben' };
  await expect(roomTool(ana).getByRole('button', showBlock)).toBeVisible();

  await undo(ana);
  await expect(workspaceBlocks(ben)).toHaveCount(1);
  await expect(workspace(ben).getByRole('treeitem', { name: /^forever/ })).toBeVisible();
});

test('undo after restoring a save point still works once someone else changed another block', async ({
  browser,
}) => {
  const [ana, ben] = [await openAppWithRooms(browser), await openAppWithRooms(browser)];
  await joinRoom(ben, await makeRoom(ana, 'Ana'), 'Ben');
  await closeTool(ana);
  await closeTool(ben);
  await paletteBlock(ana, 'repeat 4').click();
  await makeSavePoint(ana, 'one block');
  await paletteBlock(ana, 'forever').click();
  await ana.getByRole('button', { name: 'Restore one block' }).click();
  await expect(workspaceBlocks(ben)).toHaveCount(1);
  await changeFirstBlock(ben);

  await ana
    .getByRole('dialog', { name: 'Save points' })
    .getByRole('button', { name: 'Close' })
    .click();
  await undo(ana);

  await expect(workspaceBlocks(ben)).toHaveCount(2);
});

test('a drag goes on while someone else adds a block', async ({ browser }) => {
  const [ana, ben] = [await openAppWithRooms(browser), await openAppWithRooms(browser)];
  await joinRoom(ben, await makeRoom(ana, 'Ana'), 'Ben');
  await closeTool(ana);
  await paletteBlock(ana, 'repeat 4').click();
  const dragged = workspace(ana).getByRole('treeitem', { name: /^repeat/ });
  const before = await boxOf(dragged);
  const from = await bodyOf(dragged);

  await ana.mouse.move(from.x, from.y);
  await ana.mouse.down();
  await ana.mouse.move(from.x + 60, from.y + 200, { steps: 8 });
  await paletteBlock(ben, 'forever').click();
  await expect(workspace(ana).getByRole('treeitem', { name: /^forever/ })).toBeVisible();
  await expect(ana.getByTestId('drag-ghost')).toHaveCount(1);
  await ana.mouse.up();

  await expect.poll(async () => (await boxOf(dragged)).y).toBeCloseTo(before.y + 200, 0);
});

test('a reload goes back to the room', async ({ browser }) => {
  const ana = await openAppWithRooms(browser);
  await makeRoom(ana, 'Ana');
  await ana.reload();
  await ana.getByRole('button', { name: 'Live room', exact: true }).click();

  await expect(roomTool(ana).getByRole('listitem')).toHaveText([/Ana/]);
});

test('a room with a password opens only with the right one', async ({ browser }) => {
  const [ana, ben] = [await openAppWithRooms(browser), await openAppWithRooms(browser)];
  const entry = { whoCanJoin: 'People with the password', password: 'blue whale' };
  await askToJoin(ben, await makeRoom(ana, 'Ana', entry), 'Ben');
  const tool = roomTool(ben);

  await tool.getByLabel('Password').fill('red whale');
  await ben.keyboard.press('Enter');
  await expect(tool.getByRole('status')).toContainText('That is not the password');
  await tool.getByLabel('Password').fill('blue whale');
  await ben.keyboard.press('Enter');

  await expect(tool.getByRole('listitem')).toHaveCount(2);
});

test('the host lets someone in from the notification, then removes them', async ({ browser }) => {
  const [ana, ben] = [await openAppWithRooms(browser), await openAppWithRooms(browser)];
  const link = await makeRoom(ana, 'Ana', { whoCanJoin: 'People I let in' });
  await closeTool(ana);
  await askToJoin(ben, link, 'Ben');
  await expect(roomTool(ben).getByRole('status')).toContainText('Waiting for the host');

  await ana.getByRole('button', { name: 'Let in' }).click();
  await expect(roomTool(ben).getByRole('listitem')).toHaveCount(2);

  await ana.getByRole('button', { name: 'Live room', exact: true }).click();
  await roomTool(ana).getByRole('button', { name: 'Remove: Ben' }).click();
  await ana.getByRole('alertdialog').getByRole('button', { name: 'Remove' }).click();
  await expect(roomTool(ben).getByRole('status')).toContainText('took you out');
});

test("someone's pointer shows with their name, also while they drag a block", async ({
  browser,
}) => {
  const [ana, ben] = [await openAppWithRooms(browser), await openAppWithRooms(browser)];
  await paletteBlock(ana, 'repeat 4').click();
  await joinRoom(ben, await makeRoom(ana, 'Ana'), 'Ben');
  await closeTool(ana);
  await closeTool(ben);

  await workspace(ana)
    .getByRole('treeitem')
    .hover({ position: { x: 15, y: 10 } });
  await ana.mouse.down();
  const from = await inWorkspace(ana, { x: 100, y: 300 });
  await ana.mouse.move(from.x, from.y, { steps: 5 });

  const pointer = ben.locator('.rbs-person-pointer', { hasText: 'Ana' });
  await expect(pointer).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 100, 300)');
  await ana.mouse.up();
});
