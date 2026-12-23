import { expect, test, vi } from 'vitest';
import { githubLocal } from '../../git-planet/lib/github-local.ts';
import { listIssues } from '../../git-planet/lib/local-github-records.ts';
import { listReports } from '../../git-planet/services/moderate.ts';
import { fieldOf } from '../../json.ts';
import { useTemporaryLocalGithub } from './local-folder.ts';
import { send, startPlanet } from './planet-server.ts';

vi.stubEnv('SQLITE_PATH', ':memory:');
useTemporaryLocalGithub();
const MOST_REPORTS = 1000;

const report = (repo: string, about: string, sentBy: string) =>
  githubLocal.createIssue(repo, { title: about, body: '', labels: [], about, sentBy });

const sendersIn = (repo: string) => listIssues(repo).map((issue) => fieldOf(issue, 'sentBy'));

// Fills the list with `first`, then with reports of a real project, each from someone else.
async function fill(repo: string, first: [about: string, sentBy: string][]): Promise<void> {
  for (const [about, sentBy] of first) await report(repo, about, sentBy);
  for (let count = first.length; count < MOST_REPORTS; count += 1) {
    await report(repo, 'real-song', `someone-${count}`);
  }
}

test('in a full list, reports of deleted projects and repeated ones make room, and others stay', async () => {
  await githubLocal.createRepo('real-song', '');
  await fill('full', [
    ['real-song', 'ana'],
    ['deleted-song', 'ben'],
    ['real-song', 'cleo'],
    ['real-song', 'cleo'],
  ]);

  await report('full', 'real-song', 'dan');
  expect(sendersIn('full').slice(0, 3)).toEqual(['ana', 'cleo', 'cleo']);
  await report('full', 'real-song', 'eva');
  expect(sendersIn('full').slice(0, 3)).toEqual(['ana', 'cleo', 'someone-4']);

  await expect(report('full', 'real-song', 'finn')).rejects.toThrow('planet-full');
  await report('full', 'real-song', 'ana');
  expect(sendersIn('full')).toHaveLength(MOST_REPORTS);
  expect([sendersIn('full')[0], sendersIn('full').at(-1)]).toEqual(['cleo', 'ana']);
}, 30_000);

test('one caller reporting one project twice is known again, without keeping their address', async () => {
  const address = await startPlanet();
  for (const repoName of ['song-a', 'song-a', 'song-b']) {
    await send(address, 'POST', '/report', { repoName, description: 'Rude' });
  }

  const marks = listReports().map((kept) => fieldOf(kept, 'sentBy'));

  expect(marks[0]).toBe(marks[1]);
  expect(marks[2]).not.toBe(marks[0]);
  expect(JSON.stringify(listReports())).not.toContain('127.0.0.1');
});
