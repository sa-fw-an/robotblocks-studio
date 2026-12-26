import type { AddressInfo } from 'node:net';
import { beforeEach, expect, onTestFinished, test } from 'vitest';
import { getDb } from '../../git-planet/lib/db.ts';
import { makeReportsServer } from '../../git-planet/reports-page/reports-server.ts';
import { listReports } from '../../git-planet/services/moderate.ts';
import { useTemporaryLocalGithub } from './local-folder.ts';
import { sendAs } from './planet-server.ts';
import { addShared, makePlaylistOf, projectsIn, startWithPlaylists } from './playlist-calls.ts';

useTemporaryLocalGithub();

beforeEach(() => {
  getDb().exec('DELETE FROM playlists; DELETE FROM projects;');
  addShared('rain');
});

async function startPage(): Promise<string> {
  const server = makeReportsServer({ allowedOrigins: ['https://app.example.org'] });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  onTestFinished(() => {
    server.close();
  });
  // A server listening on a port gives its address as an AddressInfo, never as a pipe name.
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

const readPage = async (page: string) => (await fetch(page)).text();

async function press(page: string, action: string, fields: Record<string, string>, origin = page) {
  const response = await fetch(`${page}/${action}-playlist`, {
    method: 'POST',
    headers: { origin },
    body: new URLSearchParams(fields),
    redirect: 'manual',
  });
  return response.status;
}

async function makeReported(name: string, reason: string) {
  const address = await startWithPlaylists();
  const playlistId = await makePlaylistOf(address, 'ana', name, ['rain']);
  const report = (description: string) =>
    sendAs(null)(address, 'POST', '/playlists/report', { playlistId, description });
  await report(reason);
  return { address, playlistId, report, page: await startPage() };
}

const newestReport = () =>
  String(getDb().prepare('SELECT max(number) AS newest FROM playlist_reports').get()?.newest);

test('a reported playlist shows on the reports page, its words never as code', async () => {
  const { page, playlistId } = await makeReported('<script>rude</script>', '"><b>Unkind</b>');

  const html = await readPage(page);

  expect(html).toContain('Playlists waiting for you');
  expect(html).toContain('&lt;script&gt;rude');
  expect(html).toContain('&lt;b&gt;Unkind');
  expect(html).not.toMatch(/<script|<b>/);
  expect(html).toContain(`href="https://app.example.org/?playlist=${playlistId}"`);
  // The reports about projects are a list of their own.
  expect(listReports()).toEqual([]);
});

test('Hide takes a playlist from everyone but its maker, until it is shown again', async () => {
  const { page, address, playlistId } = await makeReported('Rude', 'Unkind');

  expect(await press(page, 'hide', { playlistId })).toBe(303);

  expect(await projectsIn(address, playlistId)).toBe(404);
  expect(await projectsIn(address, playlistId, 'ana')).toEqual(['rain']);
  const byAna = await sendAs(null)(address, 'GET', '/playlists/by/ana');
  expect(byAna.body).toEqual({ data: [] });
  await sendAs('ana')(address, 'POST', '/playlists/change', { playlistId, name: 'Kind' });
  expect(await projectsIn(address, playlistId)).toBe(404);
  expect(await readPage(page)).toContain('Playlists hidden by you');

  await press(page, 'unhide', { playlistId });
  expect(await projectsIn(address, playlistId)).toEqual(['rain']);
});

test('Dismiss forgets the reports that were on the page, not one that came later', async () => {
  const { page, address, playlistId, report } = await makeReported('Fine', 'Boring');
  const upTo = newestReport();
  await report('Came later');

  await press(page, 'dismiss', { playlistId, upTo });
  expect(await readPage(page)).toContain('Came later');

  await press(page, 'dismiss', { playlistId, upTo: newestReport() });
  expect(await readPage(page)).toContain('No reports are waiting');
  expect(await projectsIn(address, playlistId)).toEqual(['rain']);
});

test('Delete takes the playlist and its reports, and a second press does no harm', async () => {
  const { page, address, playlistId } = await makeReported('Rude', 'Unkind');

  expect(await press(page, 'delete', { playlistId })).toBe(303);
  expect(await press(page, 'delete', { playlistId })).toBe(303);

  expect(await projectsIn(address, playlistId, 'ana')).toBe(404);
  expect(await readPage(page)).toContain('No reports are waiting');
});

test("another website can not press a playlist's buttons", async () => {
  const { page, address, playlistId } = await makeReported('Safe', 'Unkind');

  expect(await press(page, 'delete', { playlistId }, 'https://evil.test')).toBe(403);

  expect(await projectsIn(address, playlistId)).toEqual(['rain']);
});
