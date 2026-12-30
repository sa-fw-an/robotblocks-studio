import { beforeEach, expect, test } from 'vitest';
import { getDb } from '../../git-planet/lib/db.ts';
import { fieldOf } from '../../json.ts';
import { useTemporaryLocalGithub } from './local-folder.ts';
import { send, sendAs } from './planet-server.ts';
import {
  addShared,
  makePlaylistOf,
  projectsIn,
  setShared,
  startWithPlaylists,
} from './playlist-calls.ts';
import { signedInAs } from './test-accounts.ts';

useTemporaryLocalGithub();

beforeEach(() => {
  getDb().exec('DELETE FROM playlists; DELETE FROM projects;');
  addShared('rain', 'wind');
});

const CHANGES = ['change', 'add', 'remove', 'removeNotShown', 'move', 'delete'];

test("nobody changes another person's playlist, and it answers as if there were none", async () => {
  const address = await startWithPlaylists();
  const playlistId = await makePlaylistOf(address, 'ana', 'Songs', ['rain', 'wind']);
  const body = { playlistId, name: 'Taken over', repoName: 'rain' };

  for (const path of CHANGES) {
    const asBen = await sendAs('ben')(address, 'POST', `/playlists/${path}`, body);
    expect(asBen, path).toEqual({ status: 404, body: { error: 'no-playlist' } });
    const signedOut = await sendAs(null)(address, 'POST', `/playlists/${path}`, body);
    expect(signedOut.status, path).toBe(401);
  }
  expect((await sendAs(null)(address, 'POST', '/playlists/make', { name: 'x' })).status).toBe(401);
  expect((await sendAs(null)(address, 'GET', '/playlists/mine')).status).toBe(401);
  expect(await projectsIn(address, playlistId)).toEqual(['rain', 'wind']);
});

test('a project that is not shared can not be added, and looks the same as one that is not there', async () => {
  const address = await startWithPlaylists();
  const playlistId = await makePlaylistOf(address, 'ana', 'Songs');
  setShared('rain', false);
  const add = (repoName: unknown) =>
    send(address, 'POST', '/playlists/add', { playlistId, repoName });

  const refused = { status: 404, body: { error: 'not-shared' } };
  expect(await add('rain')).toEqual(refused);
  expect(await add('no-such-project')).toEqual(refused);
  expect(await add(['wind'])).toEqual(refused);
  expect(await add({ toString: 'wind' })).toEqual(refused);
});

test("the owner's session, and no one else's, tells how many projects are not shown", async () => {
  const address = await startWithPlaylists();
  const playlistId = await makePlaylistOf(address, 'ana', 'Songs', ['rain']);
  setShared('rain', false);

  const { body } = await sendAs('ben')(address, 'GET', `/playlists/one/${playlistId}`);

  expect(body).toMatchObject({ projectCount: 0, cover: null });
  expect(JSON.stringify(body)).not.toMatch(/rain|notShown|accountId/);
});

test.each([
  ['no name', {}],
  ['a name of spaces', { name: ' \n\t ' }],
  ['a name nobody can see', { name: '\u200b\u200d\u2060' }],
  ['a name that is a list', { name: ['Songs'] }],
  ['a very long name', { name: 'x'.repeat(101) }],
  ['a very long description', { name: 'Songs', description: 'x'.repeat(501) }],
])('a playlist with %s gets 400', async (_what, body) => {
  const address = await startWithPlaylists();

  expect((await send(address, 'POST', '/playlists/make', body)).status).toBe(400);
});

test('HTML and SQL in a name are only words, sent as JSON', async () => {
  const address = await startWithPlaylists();
  const name = `<img src=x onerror=alert(1)>'); DROP TABLE playlists;--`;
  const playlistId = await makePlaylistOf(address, 'ana', name);

  const response = await fetch(`${address}/playlists/one/${playlistId}`);

  expect(response.headers.get('content-type')).toContain('application/json');
  expect(response.headers.get('x-content-type-options')).toBe('nosniff');
  expect(await response.json()).toMatchObject({ name });
});

test('ids are long, random and never in order, and an odd one is only not found', async () => {
  const address = await startWithPlaylists();
  const first = await makePlaylistOf(address, 'ana', 'One');
  const second = await makePlaylistOf(address, 'ana', 'Two');

  expect(first).toMatch(/^[\w-]{16}$/);
  expect(second).not.toBe(first);
  for (const id of ['1', '%', "' OR 1=1 --", '__proto__', 'x'.repeat(5000), '../mine']) {
    expect(await projectsIn(address, encodeURIComponent(id)), id).toBe(404);
  }
});

test('a body bigger than any playlist is refused before it is read whole', async () => {
  const address = await startWithPlaylists();

  const big = { name: 'Songs', description: 'x'.repeat(20_000) };
  const { status } = await send(address, 'POST', '/playlists/make', big);

  expect(status).toBe(413);
});

test('an account has at most 50 playlists, and one holds at most 100 projects', async () => {
  const address = await startWithPlaylists();
  const id = await makePlaylistOf(address, 'ana', 'Full');
  const names = Array.from({ length: 101 }, (_name, index) => `song-${String(index)}`);
  addShared(...names);
  for (const repoName of names.slice(0, 100)) {
    await send(address, 'POST', '/playlists/add', { playlistId: id, repoName });
  }
  const add = (repoName = '') =>
    send(address, 'POST', '/playlists/add', { playlistId: id, repoName });

  expect(await add(names[100])).toEqual({ status: 409, body: { error: 'playlist-full' } });
  // One that is in it already still answers well.
  expect((await add(names[0])).status).toBe(200);

  for (let more = 1; more < 50; more += 1) await makePlaylistOf(address, 'ana', String(more));
  expect(await send(address, 'POST', '/playlists/make', { name: 'One more' })).toEqual({
    status: 409,
    body: { error: 'too-many-playlists' },
  });
});

test('one caller makes only so many playlists an hour, however many accounts they have', async () => {
  const address = await startWithPlaylists();
  const makeFrom = async (username: string, caller: string) => {
    const response = await fetch(`${address}/playlists/make`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-forwarded-for': caller,
        ...signedInAs(username),
      },
      body: '{}',
    });
    return response.status;
  };
  for (let call = 0; call < 240; call += 1) {
    await makeFrom(call % 2 === 0 ? 'ana' : 'ben', `spoofed-${String(call)}, 203.0.113.9`);
  }

  expect(await makeFrom('cleo', '203.0.113.9')).toBe(429);
  expect(await makeFrom('cleo', '203.0.113.10')).toBe(400);
});

test('reports of one playlist are counted by sender, and stop at 20', async () => {
  const address = await startWithPlaylists();
  const playlistId = await makePlaylistOf(address, 'ana', 'Rude', ['rain']);
  const reportFrom = (caller: string, description: unknown) =>
    fetch(`${address}/playlists/report`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': caller },
      body: JSON.stringify({ playlistId, description }),
    }).then((response) => response.status);
  const reasons = () =>
    getDb()
      .prepare('SELECT reason FROM playlist_reports')
      .all()
      .map((row) => row.reason);

  await reportFrom('203.0.113.1', 'First');
  await reportFrom('203.0.113.1', 'Second');
  expect(reasons()).toEqual(['Second']);
  expect(await reportFrom('203.0.113.1', 'x'.repeat(1001))).toBe(400);

  for (let sender = 2; sender < 30; sender += 1) {
    expect(await reportFrom(`203.0.113.${String(sender)}`, { odd: true })).toBe(200);
  }
  expect(reasons()).toHaveLength(20);
});

test('a session that ended is told to sign in, for a playlist hidden from others', async () => {
  const address = await startWithPlaylists();
  const playlistId = await makePlaylistOf(address, 'ana', 'Songs');
  getDb().exec('UPDATE playlists SET isHiddenHere = 1');

  const response = await fetch(`${address}/playlists/one/${playlistId}`, {
    headers: { authorization: `Bearer ${'x'.repeat(43)}` },
  });

  expect(response.status).toBe(401);
  expect(await projectsIn(address, playlistId)).toBe(404);
  const { body } = await send(address, 'GET', `/playlists/one/${playlistId}`);
  expect(fieldOf(body, 'isHiddenHere')).toBe(1);
});
