import { get } from 'node:http';
import type { IncomingMessage } from 'node:http';
import { expect, test, vi } from 'vitest';
import { githubLocal } from '../../git-planet/lib/github-local.ts';
import { shareOnPlanet, useTemporaryLocalGithub } from './local-folder.ts';
import { send, startPlanet } from './planet-server.ts';

useTemporaryLocalGithub();

// Git takes its time over big saves when the computer is busy.
const SLOW = { timeout: 20_000 };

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
    shareOnPlanet('big');
    const unread: IncomingMessage[] = [];

    // 9 MB each: two are more than the 10 MB one caller may leave unread.
    for (let count = 0; count < 3; count += 1) unread.push(await askAndWait(`${address}${path}`));

    expect(unread.map((answer) => answer.statusCode)).toEqual([200, 200, 503]);
    for (const answer of unread) answer.destroy();
    await expect.poll(async () => (await fetch(`${address}${path}`)).status, SLOW).toBe(200);
  },
  60_000,
);

test('one caller has only so many big reads running at once', async () => {
  const address = await startPlanet();
  await send(address, 'POST', '/create', { repoName: 'small', projectData: 'b25l' });
  shareOnPlanet('small');
  // Reads that take as long as the test wants, like zips of full projects.
  let finish = (): void => undefined;
  const isDone = new Promise<void>((resolve) => {
    finish = resolve;
  });
  vi.spyOn(githubLocal, 'downloadZip').mockImplementation(async () => {
    await isDone;
    return Buffer.from('zip');
  });
  const read = async () => (await fetch(`${address}/download/small`)).status;

  const first = Array.from({ length: 41 }, read);

  expect(await Promise.race(first)).toBe(429);
  finish();
  expect((await Promise.all(first)).filter((status) => status === 200)).toHaveLength(40);
});
