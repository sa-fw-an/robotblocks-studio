import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, expect, onTestFinished, test } from 'vitest';
import { ACCOUNT_TABLES, PROJECT_TABLES } from '../../git-planet/lib/db-tables.ts';
import { getDb, openDatabase } from '../../git-planet/lib/db.ts';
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

useTemporaryLocalGithub();

beforeEach(() => {
  getDb().exec('DELETE FROM playlists; DELETE FROM projects;');
  addShared('rain', 'wind', 'sun');
});

test('anyone with its id sees a playlist, with its projects in order', async () => {
  const address = await startWithPlaylists();
  const made = await send(address, 'POST', '/playlists/make', {
    name: '  Weather \n songs ',
    description: 'For class 3',
  });
  const playlistId = fieldOf(made.body, 'id');
  for (const repoName of ['wind', 'rain']) {
    await send(address, 'POST', '/playlists/add', { playlistId, repoName });
  }

  const { status, body } = await sendAs(null)(
    address,
    'GET',
    `/playlists/one/${String(playlistId)}`,
  );

  expect(status).toBe(200);
  expect(body).toMatchObject({
    name: 'Weather songs',
    description: 'For class 3',
    maker: 'ana',
    projectCount: 2,
    cover: 'wind',
    projects: [
      { repoName: 'wind', projectName: 'Title of wind' },
      { repoName: 'rain', projectName: 'Title of rain' },
    ],
  });
  expect(body).not.toHaveProperty('notShownCount');
});

test('a project moves before another one, or to the end', async () => {
  const address = await startWithPlaylists();
  const playlistId = await makePlaylistOf(address, 'ana', 'Songs', ['rain', 'wind', 'sun']);
  const move = (repoName: string, before?: string) =>
    send(address, 'POST', '/playlists/move', { playlistId, repoName, before });

  await move('sun', 'rain');
  expect(await projectsIn(address, playlistId)).toEqual(['sun', 'rain', 'wind']);
  await move('sun');
  expect(await projectsIn(address, playlistId)).toEqual(['rain', 'wind', 'sun']);
});

test('a second tab with an old list never brings back or loses a project', async () => {
  const address = await startWithPlaylists();
  const playlistId = await makePlaylistOf(address, 'ana', 'Songs', ['rain', 'wind', 'sun']);
  const change = (path: string, body: object) =>
    send(address, 'POST', `/playlists/${path}`, { playlistId, ...body });
  await change('remove', { repoName: 'wind' });

  await change('remove', { repoName: 'wind' });
  await change('move', { repoName: 'wind', before: 'rain' });
  await change('move', { repoName: 'sun', before: 'wind' });
  await Promise.all([
    change('add', { repoName: 'rain' }),
    change('add', { repoName: 'wind' }),
    change('add', { repoName: 'wind' }),
  ]);

  expect(await projectsIn(address, playlistId)).toEqual(['rain', 'sun', 'wind']);
});

test('a project that stops being shared leaves the playlist, and comes back in its place', async () => {
  const address = await startWithPlaylists();
  const playlistId = await makePlaylistOf(address, 'ana', 'Songs', ['rain', 'wind', 'sun']);

  setShared('wind', false);
  expect(await projectsIn(address, playlistId)).toEqual(['rain', 'sun']);
  const { body } = await send(address, 'GET', `/playlists/one/${playlistId}`);
  expect(body).toMatchObject({ projectCount: 2, notShownCount: 1 });
  expect(JSON.stringify(body)).not.toContain('wind');

  setShared('wind', true);
  expect(await projectsIn(address, playlistId)).toEqual(['rain', 'wind', 'sun']);
});

test('its maker can take out what is not shared any more', async () => {
  const address = await startWithPlaylists();
  const playlistId = await makePlaylistOf(address, 'ana', 'Songs', ['rain', 'wind']);
  setShared('wind', false);

  const { body } = await send(address, 'POST', '/playlists/removeNotShown', { playlistId });
  setShared('wind', true);

  expect(body).toMatchObject({ notShownCount: 0 });
  expect(await projectsIn(address, playlistId)).toEqual(['rain']);
});

test("a maker's list has no empty playlist, and says which one holds a project only to its owner", async () => {
  const address = await startWithPlaylists();
  await makePlaylistOf(address, 'ana', 'Empty');
  await makePlaylistOf(address, 'ana', 'Songs', ['rain']);
  const names = (body: unknown) =>
    (fieldOf(body, 'data') as unknown[]).map((each) => fieldOf(each, 'name'));

  const theirs = await sendAs(null)(address, 'GET', '/playlists/by/Ana');
  const mine = await send(address, 'GET', '/playlists/mine?repoName=rain');

  expect(names(theirs.body)).toEqual(['Songs']);
  expect(names(mine.body)).toEqual(['Songs', 'Empty']);
  expect(mine.body).toMatchObject({ data: [{ hasProject: 1 }, { hasProject: 0 }] });
  expect(JSON.stringify(theirs.body)).not.toContain('hasProject');
});

test('one person can not have two playlists with the same name, but two people can', async () => {
  const address = await startWithPlaylists();
  const songs = await makePlaylistOf(address, 'ana', 'Songs');
  const other = await makePlaylistOf(address, 'ana', 'Other');
  const taken = { status: 409, body: { error: 'playlist-name-taken' } };

  expect(await send(address, 'POST', '/playlists/make', { name: ' SONGS' })).toEqual(taken);
  expect(
    await send(address, 'POST', '/playlists/change', { playlistId: other, name: 'songs' }),
  ).toEqual(taken);
  const same = { playlistId: songs, name: 'Songs!', description: 'Mine' };
  expect((await send(address, 'POST', '/playlists/change', same)).status).toBe(200);
  expect((await sendAs('ben')(address, 'POST', '/playlists/make', { name: 'Songs' })).status).toBe(
    200,
  );
});

test('a deleted playlist is gone, and its projects stay', async () => {
  const address = await startWithPlaylists();
  const playlistId = await makePlaylistOf(address, 'ana', 'Songs', ['rain']);

  const { body } = await send(address, 'POST', '/playlists/delete', { playlistId });

  expect(body).toEqual({ success: true });
  expect(await projectsIn(address, playlistId, 'ana')).toBe(404);
  expect(getDb().prepare("SELECT 1 FROM projects WHERE repoName = 'rain'").get()).toBeDefined();
});

test('deleting a project or an account leaves nothing of it in the playlists', async () => {
  const address = await startWithPlaylists();
  const playlistId = await makePlaylistOf(address, 'ana', 'Songs', ['rain', 'wind']);
  await sendAs('ben')(address, 'POST', '/playlists/report', { playlistId });
  const count = (table: string) =>
    getDb().prepare(`SELECT count(*) AS total FROM ${table}`).get()?.total;

  getDb().exec("DELETE FROM projects WHERE repoName = 'rain'");
  expect(count('playlist_projects')).toBe(1);
  expect(await projectsIn(address, playlistId)).toEqual(['wind']);

  getDb().exec("DELETE FROM accounts WHERE username = 'ana'");
  expect(['playlists', 'playlist_projects', 'playlist_reports'].map(count)).toEqual([0, 0, 0]);
});

test('a database from before playlists gets their tables, and keeps what it had', () => {
  const folder = mkdtempSync(join(tmpdir(), 'planet-old-database-'));
  onTestFinished(() => {
    rmSync(folder, { recursive: true });
  });
  const path = join(folder, 'projects.sqlite');
  const old = new DatabaseSync(path);
  old.exec(PROJECT_TABLES);
  old.exec(ACCOUNT_TABLES);
  old.exec("INSERT INTO projects (repoName) VALUES ('kept')");
  old.close();

  const db = openDatabase(path);
  onTestFinished(() => {
    db.close();
  });

  expect(db.prepare('SELECT repoName FROM projects').all()).toEqual([{ repoName: 'kept' }]);
  expect(db.prepare('SELECT count(*) AS total FROM playlists').get()).toEqual({ total: 0 });
});

test('the server names playlists as a feature of their own, so an app can tell an older server', async () => {
  const address = await startWithPlaylists();

  const health = await fetch(address.replace('/api/github', '/health'));

  expect(await health.json()).toEqual({ ok: true, features: ['planet-playlists', 'planet'] });
});
