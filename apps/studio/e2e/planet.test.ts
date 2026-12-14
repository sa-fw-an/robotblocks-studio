import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { openApp, pickPreset, setServerAddress, turnOnPlugins } from './app-page';
import { showTool } from './tool-page';

// The preview the e2e tests open, which the server must allow to call it.
const APP_ORIGIN = 'http://localhost:4173';

// Port 0 asks the system for any free port, so the test's server never clashes with one already running.
function findFreePort(): Promise<number> {
  return new Promise((resolve) => {
    const probe = createServer();
    probe.listen(0, () => {
      const address = probe.address();
      const port = typeof address === 'object' && address !== null ? address.port : 0;
      probe.close(() => {
        resolve(port);
      });
    });
  });
}

// The real local server, with Planet on and an empty data folder of its own.
async function startServer(dataDir: string): Promise<{ server: ChildProcess; address: string }> {
  const port = await findFreePort();
  const server = spawn('node', ['server/main.ts'], {
    env: {
      ...process.env,
      PORT: String(port),
      DATA_DIR: dataDir,
      PLANET: 'on',
      ALLOWED_ORIGINS: APP_ORIGIN,
    },
    stdio: 'ignore',
  });
  // The server listens on 127.0.0.1 only, so the address names it, not localhost, which may mean ::1.
  const address = `http://127.0.0.1:${String(port)}`;
  await expect
    .poll(() =>
      fetch(`${address}/health`).then(
        (answer) => answer.ok,
        () => false,
      ),
    )
    .toBe(true);
  return { server, address };
}

test('a project published to Planet shows in Explore and in My projects, and opens again', async ({
  page,
}) => {
  const dataDir = mkdtempSync(join(tmpdir(), 'planet-e2e-'));
  const { server, address } = await startServer(dataDir);
  try {
    await openApp(page);
    await pickPreset(page, 'Art');
    await turnOnPlugins(page, ['Planet']);
    await setServerAddress(page, address);
    const planet = await showTool(page, 'Planet');

    await planet.getByRole('button', { name: 'Publish this project…' }).click();
    const publish = page.getByRole('dialog', { name: 'Publish to Planet' });
    await publish.getByRole('textbox', { name: 'Title' }).fill('Square spiral');
    await publish.getByRole('textbox', { name: 'Tags, split by spaces' }).fill('art loop');
    await expect(
      publish.getByRole('img', { name: 'The stage at the end of the project' }),
    ).toBeVisible();
    await publish.getByRole('button', { name: 'Publish' }).click();
    await expect(planet.getByRole('status')).toHaveText('Published. It is in My projects.');

    await planet.getByRole('button', { name: 'Find' }).click();
    await expect(planet.getByRole('heading', { name: 'Square spiral' })).toBeVisible();
    await planet.getByRole('button', { name: 'My projects' }).click();
    await expect(planet.getByText('Square spiral')).toBeVisible();

    await planet.getByRole('button', { name: 'Explore' }).click();
    await planet
      .getByRole('group', { name: 'Square spiral' })
      .getByRole('button', { name: 'Open' })
      .click();
    // The workspace is empty, so nothing asks "Replace or merge?". The published project is this
    // same project, so My Projects asks whether to replace it or keep both.
    await page
      .getByRole('alertdialog', { name: 'This project is already in My Projects:' })
      .getByRole('button', { name: 'Replace it' })
      .click();
    await expect(planet.getByRole('status')).toHaveText('Opened.');
  } finally {
    server.kill();
    rmSync(dataDir, { recursive: true, force: true });
  }
});
