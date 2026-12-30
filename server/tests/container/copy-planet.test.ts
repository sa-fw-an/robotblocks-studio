import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { copyPlanet } from '../../container/copy-planet.ts';
import { openDatabase } from '../../git-planet/lib/db.ts';
import { githubLocal } from '../../git-planet/lib/github-local.ts';
import { listReports } from '../../git-planet/services/moderate.ts';

let folder = '';
const livePath = () => join(folder, 'projects.sqlite');
const copyFolder = () => join(folder, 'copy');

beforeEach(async () => {
  folder = mkdtempSync(join(tmpdir(), 'copy-planet-'));
  vi.stubEnv('LOCAL_GITHUB_DIR', join(folder, 'git-planet'));
  const db = openDatabase(livePath());
  for (const repoName of ['rain', 'sun']) {
    await githubLocal.createRepo(repoName, '');
    const save = Buffer.from(`the save of ${repoName}`).toString('base64');
    await githubLocal.putFile(repoName, { path: 'projectData.json', base64: save, message: 'Add' });
    db.prepare('INSERT INTO projects (repoName) VALUES (?)').run(repoName);
  }
  db.close();
});

afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(folder, { recursive: true, force: true });
});

test('a copy of Planet has every project with its save, and the reports', async () => {
  const report = { title: 'Rude', body: '', labels: [], about: 'rain', sentBy: 'someone' };
  await githubLocal.createIssue('planet-moderation', report);

  await copyPlanet(livePath(), copyFolder());

  const copy = openDatabase(join(copyFolder(), 'projects.sqlite'));
  const names = copy.prepare('SELECT repoName FROM projects ORDER BY repoName').all();
  copy.close();
  vi.stubEnv('LOCAL_GITHUB_DIR', join(copyFolder(), 'git-planet'));
  expect(names).toEqual([{ repoName: 'rain' }, { repoName: 'sun' }]);
  expect((await githubLocal.getFile('sun', 'projectData.json')).text).toBe('the save of sun');
  expect(listReports()).toMatchObject([{ title: 'Rude' }]);
});

test.each([
  ['a repo is gone', '', 'The project rain has no repo'],
  ['a repo has lost its saves', 'objects', 'Command failed: git'],
])('no copy is made when %s', async (_when, lost, words) => {
  rmSync(join(folder, 'git-planet/repos/local/rain', lost), { recursive: true });

  await expect(copyPlanet(livePath(), copyFolder())).rejects.toThrow(words);
});

test('no copy is made of a Planet that is not there', async () => {
  rmSync(livePath());

  await expect(copyPlanet(livePath(), copyFolder())).rejects.toThrow('There is no Planet');
});
