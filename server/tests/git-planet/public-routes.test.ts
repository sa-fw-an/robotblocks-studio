import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { getDb } from '../../git-planet/lib/db.ts';
import { readConfig } from '../../config.ts';
import { fieldOf } from '../../json.ts';
import { planet } from '../../routes/planet.ts';
import { useTemporaryLocalGithub } from './local-folder.ts';
import { moveTimeOn, send, sendAs, startPlanet } from './planet-server.ts';

// No mocks: these run against the local stand-in for GitHub, the default.
const localGithub = useTemporaryLocalGithub();

function addProject(
  repoName: string,
  fields: { projectName?: string; theme?: string; visible?: number } = {},
) {
  getDb()
    .prepare(
      'INSERT INTO projects (repoName, projectName, description, theme, visible) VALUES (?, ?, ?, ?, ?)',
    )
    .run(
      repoName,
      fields.projectName ?? repoName,
      'A short tune',
      fields.theme ?? '',
      fields.visible ?? 1,
    );
}

test('Planet is off unless GIT_PLANET is on', () => {
  expect(planet.makeRouter(readConfig({}).environment)).toBeNull();
  expect(planet.makeRouter({ GIT_PLANET: 'on' })).not.toBeNull();
});

test('GET /health lists planet when it is on', async () => {
  const address = await startPlanet();

  const response = await fetch(address.replace('/api/github', '/health'));

  expect(await response.json()).toEqual({ ok: true, features: ['planet'] });
});

test('a body that is not JSON answers 400', async () => {
  const address = await startPlanet();

  const response = await fetch(`${address}/like`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{not json',
  });

  expect(response.status).toBe(400);
});

test('a change from a page that is not allowed answers 403', async () => {
  const address = await startPlanet();

  const response = await fetch(`${address}/toggleVisibility`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', origin: 'https://elsewhere.example' },
    body: '{}',
  });

  expect(response.status).toBe(403);
});

test('a like counts once, and an unlike takes it away once', async () => {
  const address = await startPlanet();
  addProject('liked-song');
  const like = (isLike: boolean) =>
    send(address, 'POST', '/like', { repoName: 'liked-song', userId: 'ana', like: isLike });

  expect((await like(true)).body).toEqual({ repoName: 'liked-song', liked: true, likes: 1 });
  expect((await like(true)).body).toEqual({ repoName: 'liked-song', liked: false, likes: 1 });
  expect((await like(false)).body).toEqual({ repoName: 'liked-song', liked: true, likes: 0 });
  expect((await like(false)).body).toEqual({ repoName: 'liked-song', liked: false, likes: 0 });
});

test('one caller changes only so many likes in an hour, and can still save after that', async () => {
  const address = await startPlanet();
  addProject('pushed-song');
  const statuses: number[] = [];
  for (let person = 0; person < 151; person += 1) {
    const like = { repoName: 'pushed-song', userId: `person ${person}`, like: true };
    statuses.push((await send(address, 'POST', '/like', like)).status);
  }

  expect(statuses.slice(0, 150)).not.toContain(429);
  expect(statuses[150]).toBe(429);
  expect((await send(address, 'PUT', '/edit', { repoName: 'none' })).status).toBe(404);
});

test('a hidden project cannot be liked', async () => {
  const address = await startPlanet();
  addProject('hidden-song', { visible: 0 });

  const liked = await send(address, 'POST', '/like', {
    repoName: 'hidden-song',
    userId: 'ana',
    like: true,
  });

  expect(liked.status).toBe(404);
});

test('search finds published projects by the start of a word, and never hidden ones', async () => {
  const address = await startPlanet();
  addProject('drum-loop', { projectName: 'Thunder drums' });
  addProject('secret-drums', { projectName: 'Secret drums', visible: 0 });

  const { body } = await send(address, 'GET', '/search?q=thund%20dru');

  expect(body).toMatchObject({ data: [{ repoName: 'drum-loop' }], meta: { total: 1 } });
});

test.each([
  ['in-hindi', 'हिन्दी गीत', 'गीत'],
  ['in-tamil', 'தமிழ் பாடல்', 'பாட'],
  ['whole-letters', 'Tiếng Việt', 'việt'.normalize('NFD')],
  ['letters-in-parts', 'Nhạc điện tử'.normalize('NFD'), 'điện'],
])('search finds words with vowel signs or accents: %s', async (repoName, projectName, typed) => {
  const address = await startPlanet();
  addProject(repoName, { projectName });

  const { body } = await send(address, 'GET', `/search?q=${encodeURIComponent(typed)}`);

  expect(body).toMatchObject({ data: [{ repoName }], meta: { total: 1 } });
});

test('search finds a Chinese, Japanese or Thai word inside a phrase, a page at a time, and never a hidden project', async () => {
  const address = await startPlanet();
  addProject('taiko-1', { projectName: '和太鼓ループ' });
  addProject('taiko-2', { projectName: 'Drums 速い太鼓の曲' });
  addProject('taiko-hidden', { projectName: '和太鼓', visible: 0 });
  addProject('thai-drums', { projectName: 'เพลงกลองเร็ว' });
  const find = async (query: string) =>
    (await send(address, 'GET', `/search?${new URLSearchParams(query).toString()}`)).body;

  expect(await find('q=太鼓&limit=1&page=2')).toMatchObject({
    data: [{ repoName: expect.stringMatching(/^taiko-[12]$/) as unknown }],
    meta: { total: 2, totalPages: 2 },
  });
  expect(await find('q=drum 太鼓')).toMatchObject({
    data: [{ repoName: 'taiko-2' }],
    meta: { total: 1 },
  });
  expect(await find('q=กลอง')).toMatchObject({ data: [{ repoName: 'thai-drums' }] });
});

test('an underscore typed beside a Japanese word stands for itself', async () => {
  const address = await startPlanet();
  addProject('any-letter', { projectName: '夜の雨x音' });
  addProject('underscore', { projectName: '夜の雨_音' });

  const { body } = await send(address, 'GET', `/search?q=${encodeURIComponent('雨_音')}`);

  expect(body).toMatchObject({ data: [{ repoName: 'underscore' }], meta: { total: 1 } });
});

test('search with only marks in it finds nothing instead of failing', async () => {
  const address = await startPlanet();

  const { status, body } = await send(address, 'GET', '/search?q=%22*%22');

  expect(status).toBe(200);
  expect(body).toMatchObject({ data: [], meta: { total: 0 } });
});

test('allRepos lists only the projects with a whole tag, and never hidden ones', async () => {
  const address = await startPlanet();
  addProject('tagged-rock', { theme: 'rock,loop' });
  addProject('tagged-rocket', { theme: 'rocket' });
  addProject('tagged-hidden', { theme: 'rock', visible: 0 });
  moveTimeOn();

  const { body } = await send(address, 'GET', '/allRepos?topic=rock');

  expect(body).toMatchObject({ data: [{ repoName: 'tagged-rock' }], meta: { total: 1 } });
});

test('the list of tags has none that only a hidden project uses', async () => {
  const address = await startPlanet();
  addProject('shown-tag', { theme: 'jazz' });
  addProject('hidden-tag', { theme: 'jazz,my-secret-tag', visible: 0 });
  moveTimeOn();

  const { body } = await send(address, 'GET', '/tagManifest');

  expect(body).toMatchObject({ data: { jazz: { usageCount: 1 } } });
  expect(JSON.stringify(body)).not.toContain('my-secret-tag');
});

test.each([
  ['POST', '/publish', 10, 150],
  ['PUT', '/toggleVisibility', 20, 150],
  ['POST', '/create', 60, 240],
  ['PUT', '/details', 300, 1200],
] as const)(
  'one account may call %s %s only %i times an hour, and a class at one address many more',
  async (method, path, most, mostAtOneAddress) => {
    const address = await startPlanet();
    const body = { repoName: 'none', visible: true };
    const statuses: number[] = [];
    for (let call = 0; call <= most; call += 1) {
      statuses.push((await send(address, method, path, body)).status);
    }

    expect(statuses.slice(0, most)).not.toContain(429);
    expect(statuses[most]).toBe(429);
    // Signed out, the calls count for the address, with those above.
    const signedOut = sendAs(null);
    const left = mostAtOneAddress - statuses.length;
    for (let call = 0; call < left; call += 1) await signedOut(address, method, path, body);
    expect((await sendAs('ben')(address, method, path, body)).status).toBe(429);
  },
);

test('the list of tags has only the ten used most', async () => {
  const address = await startPlanet();
  for (let tag = 0; tag < 12; tag += 1) addProject(`tag-song-${tag}`, { theme: `often,tag${tag}` });
  moveTimeOn();

  const { body } = await send(address, 'GET', '/tagManifest');

  const tags = Object.keys(fieldOf(body, 'data') ?? {});
  expect(tags).toHaveLength(10);
  expect(tags[0]).toBe('often');
});

test('the tags are counted once for everyone within a few seconds, then again', async () => {
  const address = await startPlanet();
  moveTimeOn();
  const first = await send(address, 'GET', '/tagManifest');
  for (let song = 0; song < 20; song += 1) addProject(`new-song-${song}`, { theme: 'brand-new' });

  expect((await send(address, 'GET', '/tagManifest')).body).toEqual(first.body);
  moveTimeOn();

  const { body } = await send(address, 'GET', '/tagManifest');
  expect(body).toMatchObject({ data: { 'brand-new': { usageCount: 20 } } });
});

test('report allows 60 calls an hour from one caller, then answers 429', async () => {
  const address = await startPlanet();
  const statuses: number[] = [];
  for (let call = 0; call < 61; call += 1) {
    statuses.push((await send(address, 'POST', '/report', { repoName: 'some-song' })).status);
  }

  expect(statuses.slice(0, 60).every((status) => status === 200)).toBe(true);
  expect(statuses[60]).toBe(429);
  const issues: unknown = JSON.parse(
    readFileSync(join(localGithub, 'issues', 'local', 'planet-moderation.json'), 'utf8'),
  );
  expect(issues).toHaveLength(60);
});
