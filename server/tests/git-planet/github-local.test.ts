import { randomBytes } from 'node:crypto';
import { expect, test } from 'vitest';
import { githubLocal } from '../../git-planet/lib/github-local.ts';
import { statusOf } from '../../git-planet/lib/http-error.ts';
import { fieldOf } from '../../json.ts';
import { useTemporaryLocalGithub } from './local-folder.ts';

useTemporaryLocalGithub();

const toBase64 = (text: string) => Buffer.from(text).toString('base64');

async function statusOfCall(call: Promise<unknown>): Promise<number | undefined> {
  return call.then(
    () => undefined,
    (error: unknown) => statusOf(error),
  );
}

test('a new repo answers its name and a local page address', async () => {
  expect(await githubLocal.createRepo('new-song', 'A song')).toEqual({
    name: 'new-song',
    htmlUrl: 'http://localhost:8787/local-github/local/new-song',
  });
  expect(await githubLocal.getDescription('new-song')).toBe('A song');
});

test('a repo name that is taken answers 422, as GitHub does', async () => {
  await githubLocal.createRepo('taken', '');

  const error: unknown = await githubLocal
    .createRepo('taken', '')
    .catch((caught: unknown) => caught);

  expect(statusOf(error)).toBe(422);
  expect(String(error)).toContain('name already exists');
});

test('a file put in a repo reads back with its content and sha', async () => {
  await githubLocal.createRepo('files', '');

  await githubLocal.putFile('files', {
    path: 'a.json',
    base64: toBase64('"one"'),
    message: 'Add a.json',
  });
  const file = await githubLocal.getFile('files', 'a.json');

  expect(file.text).toBe('"one"');
  expect(file.base64).toBe(toBase64('"one"'));
  expect(file.sha).toMatch(/^[0-9a-f]{40}$/);
});

test('replacing a file needs the sha of the one it replaces', async () => {
  await githubLocal.createRepo('replace', '');
  await githubLocal.putFile('replace', { path: 'a.json', base64: toBase64('1'), message: 'one' });
  const { sha } = await githubLocal.getFile('replace', 'a.json');
  const put = (fileSha?: string) =>
    githubLocal.putFile('replace', {
      path: 'a.json',
      base64: toBase64('2'),
      message: 'two',
      ...(fileSha === undefined ? {} : { sha: fileSha }),
    });

  expect(await statusOfCall(put())).toBe(422);
  expect(await statusOfCall(put('0'.repeat(40)))).toBe(409);
  await put(sha);
  expect((await githubLocal.getFile('replace', 'a.json')).text).toBe('2');
});

test('the commits list newest first, in the shape GitHub uses, and each one keeps its files', async () => {
  await githubLocal.createRepo('history', '');
  await githubLocal.putFile('history', { path: 'a.json', base64: toBase64('1'), message: 'First' });
  const first = await githubLocal.getFile('history', 'a.json');
  await githubLocal.putFile('history', {
    path: 'a.json',
    base64: toBase64('2'),
    message: 'Second',
    sha: first.sha,
  });

  const commits = await githubLocal.listCommits('history');

  expect(commits).toHaveLength(2);
  expect(commits[0]).toMatchObject({ commit: { message: 'Second', author: { name: 'Planet' } } });
  const oldSha = String(fieldOf(commits[1], 'sha'));
  expect((await githubLocal.getFile('history', 'a.json', oldSha)).text).toBe('1');
});

test('a missing repo, file or unsafe name answers 404', async () => {
  await githubLocal.createRepo('lonely', '');

  expect(await statusOfCall(githubLocal.getFile('no-such-repo', 'a.json'))).toBe(404);
  expect(await statusOfCall(githubLocal.getFile('lonely', 'a.json'))).toBe(404);
  expect(await statusOfCall(githubLocal.getFile('..', 'a.json'))).toBe(404);
  expect(await statusOfCall(githubLocal.getFile('lonely', 'a.json', '--output=x'))).toBe(404);
});

test('a branch, a file on it and a pull request from it', async () => {
  await githubLocal.createRepo('branches', '');
  await githubLocal.putFile('branches', { path: 'a.json', base64: toBase64('1'), message: 'one' });
  const mainSha = await githubLocal.getBranchSha('branches', 'main');

  const branch = await githubLocal.createBranch('branches', 'idea', mainSha);
  const { sha } = await githubLocal.getFile('branches', 'a.json', 'idea');
  await githubLocal.putFile('branches', {
    path: 'a.json',
    base64: toBase64('2'),
    message: 'two',
    branch: 'idea',
    sha,
  });
  const pull = await githubLocal.createPull('branches', {
    title: 'Idea',
    head: 'idea',
    base: 'main',
    body: '',
    bytes: 1,
  });

  expect(branch).toMatchObject({ ref: 'refs/heads/idea', object: { sha: mainSha } });
  expect((await githubLocal.getFile('branches', 'a.json')).text).toBe('1');
  expect(pull.html_url).toBe('http://localhost:8787/local-github/local/branches/pull/1');
  expect(await githubLocal.listOpenPulls('branches')).toMatchObject([{ head: { ref: 'idea' } }]);
});

test('a repo downloads as a zip file', async () => {
  await githubLocal.createRepo('zipped', '');
  await githubLocal.putFile('zipped', { path: 'a.json', base64: toBase64('1'), message: 'one' });

  const zip = await githubLocal.downloadZip('zipped');

  expect(zip.subarray(0, 2).toString()).toBe('PK');
});

test('a closed pull request is gone, with its branch, and its space comes back', async () => {
  await githubLocal.createRepo('closing', '');
  await githubLocal.putFile('closing', { path: 'a.json', base64: toBase64('1'), message: 'one' });
  const mainSha = await githubLocal.getBranchSha('closing', 'main');
  await githubLocal.createBranch('closing', 'offer', mainSha);
  const { sha } = await githubLocal.getFile('closing', 'a.json', 'offer');
  const before = githubLocal.sizeOf('closing');
  const base64 = randomBytes(500_000).toString('base64');
  await githubLocal.putFile('closing', {
    path: 'a.json',
    base64,
    message: 'big',
    branch: 'offer',
    sha,
  });
  const pull = { title: 'Big', head: 'offer', base: 'main', body: '', bytes: 500_000 };
  await githubLocal.createPull('closing', pull);

  await githubLocal.closePull('closing', 1);

  expect(await githubLocal.listOpenPulls('closing')).toEqual([]);
  expect(await statusOfCall(githubLocal.getBranchSha('closing', 'offer'))).toBe(404);
  expect((await githubLocal.getFile('closing', 'a.json')).text).toBe('1');
  expect(githubLocal.sizeOf('closing')).toBeLessThan(before + 50_000);
  expect(await statusOfCall(githubLocal.closePull('closing', 1))).toBe(404);
});
