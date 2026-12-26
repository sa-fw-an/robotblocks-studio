import { mkdirSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { expect, onTestFinished, test } from 'vitest';
import { getDb } from '../../git-planet/lib/db.ts';
import { makeReportsServer } from '../../git-planet/reports-page/reports-server.ts';
import { deleteProject, listReports } from '../../git-planet/services/moderate.ts';
import { shareOnPlanet, useTemporaryLocalGithub } from './local-folder.ts';
import { send, sendAs, startPlanet } from './planet-server.ts';

const folder = useTemporaryLocalGithub();
const APP = 'https://app.example.org';

async function startPage(): Promise<string> {
  const server = makeReportsServer({ allowedOrigins: [APP] });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  onTestFinished(() => {
    server.close();
  });
  // A server listening on a port gives its address as an AddressInfo, never as a pipe name.
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

/** A shared project with a report for each reason. */
async function makeReported(planet: string, repoName: string, reasons: string[]): Promise<void> {
  await send(planet, 'POST', '/create', { repoName, projectData: 'b25l' });
  shareOnPlanet(repoName);
  for (const description of reasons) {
    await send(planet, 'POST', '/report', { repoName, description });
  }
}

const readPage = async (page: string) => (await fetch(page)).text();
const newestReport = () => String(listReports().at(-1)?.number);

// Presses a button as the page's own form does.
async function press(page: string, action: string, fields: Record<string, string>, origin = page) {
  const response = await fetch(`${page}/${action}`, {
    method: 'POST',
    headers: { origin },
    body: new URLSearchParams(fields),
    redirect: 'manual',
  });
  return response.status;
}

const isOpenToOthers = async (planet: string, repoName: string) =>
  (await sendAs('ben')(planet, 'GET', `/getProjectData?repoName=${repoName}`)).status === 200;

test('the page shows each reported project with its reasons, the most reported first', async () => {
  const planet = await startPlanet();
  await makeReported(planet, 'once', ['Loud']);
  await makeReported(planet, 'twice', ['Rude words', 'Not kind']);

  const html = await readPage(await startPage());

  expect(html).toContain('Rude words');
  expect(html).toContain(`href="${APP}/?id=twice"`);
  expect(html.indexOf('id=twice')).toBeLessThan(html.indexOf('id=once'));
});

test("a caller's words never become part of the page's code", async () => {
  const planet = await startPlanet();
  const words = `"><script>alert(1)</script><img src=x onerror='alert(1)'>`;
  await makeReported(planet, 'tricky', [words]);
  await send(planet, 'PUT', '/details', {
    repoName: 'tricky',
    projectName: '<script>x</script>',
    description: '</p><form action="//other.test">',
    tags: [],
  });

  const html = await readPage(await startPage());

  expect(html).not.toMatch(/<script|<img src=x|<form action="\/\/other/);
  expect(html).toContain('&lt;script&gt;alert(1)');
});

test('a hidden project stays hidden until it is shown again, whatever its maker does', async () => {
  const planet = await startPlanet();
  const page = await startPage();
  await makeReported(planet, 'hide-me', ['Rude']);

  expect(await press(page, 'hide', { repoName: 'hide-me' })).toBe(303);

  expect(await isOpenToOthers(planet, 'hide-me')).toBe(false);
  const refused = { status: 403, body: { error: 'hidden-by-moderator' } };
  expect(await send(planet, 'POST', '/publish', { repoName: 'hide-me' })).toEqual(refused);
  const show = { repoName: 'hide-me', visible: true };
  expect(await send(planet, 'PUT', '/toggleVisibility', show)).toEqual(refused);
  expect(await isOpenToOthers(planet, 'hide-me')).toBe(false);
  // Its maker still has it.
  expect((await send(planet, 'GET', '/getProjectData?repoName=hide-me')).status).toBe(200);

  await press(page, 'hide', { repoName: 'hide-me' });
  await press(page, 'unhide', { repoName: 'hide-me' });
  expect(await isOpenToOthers(planet, 'hide-me')).toBe(true);
});

test('showing a project again never shares one its maker had taken off Planet', async () => {
  const planet = await startPlanet();
  const page = await startPage();
  for (const repoName of ['before', 'meanwhile']) await makeReported(planet, repoName, ['Rude']);
  const takeOff = (repoName: string) =>
    send(planet, 'PUT', '/toggleVisibility', { repoName, visible: false });

  await takeOff('before');
  for (const repoName of ['before', 'meanwhile']) await press(page, 'hide', { repoName });
  await takeOff('meanwhile');
  for (const repoName of ['before', 'meanwhile']) await press(page, 'unhide', { repoName });

  expect(await isOpenToOthers(planet, 'before')).toBe(false);
  expect(await isOpenToOthers(planet, 'meanwhile')).toBe(false);
  expect((await send(planet, 'POST', '/publish', { repoName: 'before' })).status).toBe(200);
});

test('Dismiss clears the reports that were on the page, not one that came later', async () => {
  const planet = await startPlanet();
  const page = await startPage();
  await makeReported(planet, 'fine', ['Boring']);
  await makeReported(planet, 'other', ['About another']);
  const upTo = newestReport();
  await send(planet, 'POST', '/report', { repoName: 'fine', description: 'Came later' });

  await press(page, 'dismiss', { repoName: 'fine', upTo });

  const html = await readPage(page);
  expect(html).not.toContain('Boring');
  expect(html).toContain('Came later');
  expect(html).toContain('About another');
  expect(await isOpenToOthers(planet, 'fine')).toBe(true);
});

test('Dismiss on an old page never takes a report that came after the page was made', async () => {
  const planet = await startPlanet();
  const page = await startPage();
  await makeReported(planet, 'two-tabs', ['Read']);
  const upTo = newestReport();
  await press(page, 'dismiss', { repoName: 'two-tabs', upTo });
  await send(planet, 'POST', '/report', { repoName: 'two-tabs', description: 'Not read yet' });

  await press(page, 'dismiss', { repoName: 'two-tabs', upTo });

  expect(await readPage(page)).toContain('Not read yet');
});

test('a report that names its project only in its title still shows, and can be dismissed', async () => {
  const planet = await startPlanet();
  const page = await startPage();
  await makeReported(planet, 'old-report', []);
  // As a server from before projects were named in `about` kept it.
  const sentAt = new Date().toISOString();
  const old = {
    number: 1,
    title: 'Report: Project old-report',
    body: 'Unkind',
    created_at: sentAt,
  };
  mkdirSync(join(folder, 'issues', 'local'), { recursive: true });
  writeFileSync(join(folder, 'issues', 'local', 'planet-moderation.json'), JSON.stringify([old]));
  expect(await readPage(page)).toContain('Unkind');

  await press(page, 'dismiss', { repoName: 'old-report', upTo: newestReport() });

  expect(await readPage(page)).not.toContain('Unkind');
});

test('the maker of a hidden project can not share a copy of it instead', async () => {
  const planet = await startPlanet();
  await makeReported(planet, 'copy-me', ['Rude']);
  await press(await startPage(), 'hide', { repoName: 'copy-me' });

  const copies = [
    await send(planet, 'POST', '/fork', { repositoryName: 'copy-me' }),
    await send(planet, 'POST', '/forkHistory', { sourceRepo: 'copy-me' }),
  ];

  expect(copies.map(({ status }) => status)).toEqual([403, 403]);
});

test('Delete takes the project and its reports, and a second press does no harm', async () => {
  const planet = await startPlanet();
  const page = await startPage();
  await makeReported(planet, 'delete-me', ['Rude']);

  expect(await press(page, 'delete', { repoName: 'delete-me' })).toBe(303);
  expect(await press(page, 'delete', { repoName: 'delete-me' })).toBe(303);

  expect(await readPage(page)).not.toContain('delete-me');
  expect(getDb().prepare("SELECT 1 FROM projects WHERE repoName = 'delete-me'").get()).toBe(
    undefined,
  );
});

test('reports about projects that are gone can be cleared together', async () => {
  const planet = await startPlanet();
  const page = await startPage();
  await makeReported(planet, 'gone-soon', ['Rude']);
  await makeReported(planet, 'still-here', ['Keep this one']);
  await deleteProject('gone-soon');
  await send(planet, 'POST', '/report', { repoName: '../never-was', description: 'x' });
  expect(await readPage(page)).toContain('not on Planet any more: 2.');

  await press(page, 'dismiss-gone', {});

  const html = await readPage(page);
  expect(html).not.toContain('not on Planet any more');
  expect(html).toContain('Keep this one');
});

test('another website can neither press a button nor read the page', async () => {
  const planet = await startPlanet();
  const page = await startPage();
  await makeReported(planet, 'safe', ['Rude']);

  for (const origin of ['https://other.test', 'http://localhost:5173', 'null']) {
    expect(await press(page, 'delete', { repoName: 'safe' }, origin)).toBe(403);
  }
  expect(await isOpenToOthers(planet, 'safe')).toBe(true);
  expect(await statusForHost(page, 'other.test')).toBe(403);
  expect(await statusForHost(page, 'localhost.other.test')).toBe(403);
  expect(await statusForHost(page, 'localhost:9999')).toBe(200);
});

// fetch never sends another Host, so this asks as a website would whose name leads to this computer.
function statusForHost(page: string, host: string): Promise<number | undefined> {
  return new Promise((resolve, reject) => {
    request(page, { headers: { host } }, (response) => {
      response.resume();
      resolve(response.statusCode);
    })
      .on('error', reject)
      .end();
  });
}

test('the public server has no way to the page or its buttons', async () => {
  const address = (await startPlanet()).replace('/api/github', '');

  for (const path of ['/', '/page.css', '/picture', '/hide', '/delete', '/reports']) {
    expect((await fetch(address + path)).status, path).toBe(404);
  }
});
