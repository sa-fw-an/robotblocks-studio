import { get } from 'node:http';
import type { IncomingMessage } from 'node:http';
import { expect, test, vi } from 'vitest';
import { useTemporaryLocalGithub } from './local-folder.ts';
import { send, startPlanet } from './planet-server.ts';

vi.stubEnv('SQLITE_PATH', ':memory:');
useTemporaryLocalGithub();

// Asks for something big and reads none of it.
function askAndWait(address: string): Promise<IncomingMessage> {
  return new Promise((resolve, reject) => {
    get(address, (answer) => {
      answer.pause();
      answer.on('error', () => undefined);
      resolve(answer);
    }).on('error', reject);
  });
}

test.each(['/getProjectData?repoName=big', '/getProjectDataAtCommit?repoName=big&sha=main'])(
  'callers who read nothing of %s soon get no more',
  async (path) => {
    const address = await startPlanet();
    await send(address, 'POST', '/create', {
      repoName: 'big',
      projectData: 'x'.repeat(9_000_000),
    });
    const unread: IncomingMessage[] = [];

    // 9 MB each: six are more than the 50 MB one caller may leave unread.
    for (let count = 0; count < 7; count += 1) unread.push(await askAndWait(`${address}${path}`));

    expect(unread.map((answer) => answer.statusCode)).toEqual([200, 200, 200, 200, 200, 200, 503]);
    for (const answer of unread) answer.destroy();
    await expect.poll(async () => (await fetch(`${address}${path}`)).status).toBe(200);
  },
);
