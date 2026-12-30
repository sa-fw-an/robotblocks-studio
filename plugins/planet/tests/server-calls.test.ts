// @vitest-environment happy-dom
import { afterEach, expect, test, vi } from 'vitest';
import type { ServerCheckService } from '../../server-check/services';
import { fetchThumbnail, likeProject, listProjects } from '../explore-calls';
import { makeProject, remixProject, saveVersion } from '../project-calls';
import { remixedToSave } from '../save-text';
import { closeOffer, fetchVersions } from '../version-calls';
import { ADDRESS, LIST, ROW, SAVE_BASE64, SAVE_BYTES, fakeServer } from './show-planet';

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

const SERVER: ServerCheckService = {
  checkFeature: () => Promise.resolve({ isOn: true, address: ADDRESS }),
  watchFeature: () => () => undefined,
  whyOff: (reason) => reason,
  call: () => Promise.resolve({ isOk: false, error: 'no-answer' }),
};

const NEWEST = { text: '', maker: '', tag: '', order: 'createdAt' as const };

test('Explore asks for one page of projects in an order, with a tag', async () => {
  const calls = fakeServer(LIST);

  await listProjects(SERVER, { text: '', maker: '', tag: 'loop', order: 'likes' }, 2);

  expect(calls[0]?.path).toBe('/allRepos?page=2&limit=24&sort=likes&topic=loop');
});

test('a change sends the token of my session, and never in the body', async () => {
  const calls = fakeServer({ '/closePR': { success: true } });

  await closeOffer(SERVER, { repoName: 'my-tune', token: 't1' }, 3);

  expect(calls[0]).toMatchObject({ body: { repoName: 'my-tune', number: 3 }, token: 't1' });
  expect(JSON.stringify(calls[0]?.body)).not.toContain('t1');
});

test('search words use the search route, which finds the best matches first', async () => {
  const calls = fakeServer({});

  await listProjects(SERVER, { ...NEWEST, text: ' rain ', tag: 'loop' }, 1);

  expect(calls[0]?.path).toBe('/search?page=1&limit=24&q=rain');
});

test('a page of projects is read field by field, leaving out rows that are not projects', async () => {
  fakeServer({
    '/allRepos': { data: [ROW, { projectName: 'no repo' }], meta: { page: 1, totalPages: 2 } },
  });

  const answer = await listProjects(SERVER, NEWEST, 1);

  expect(answer).toEqual({
    isOk: true,
    value: {
      projects: [
        {
          repoName: 'rain-song',
          title: 'Rain song',
          description: 'Drops',
          tags: ['loop', 'calm'],
          maker: 'Ana',
          hasMakerPage: false,
          likes: 3,
          downloads: 7,
          hasThumbnail: false,
          isShown: true,
          created: ROW.createdAt,
          updated: ROW.updatedAt,
        },
      ],
      hasMore: true,
      isKeptHere: false,
    },
  });
});

test('when Planet can not be reached, Explore shows the page this browser saw last', async () => {
  fakeServer(LIST);
  await listProjects(SERVER, NEWEST, 1);
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')));

  const answer = await listProjects(SERVER, NEWEST, 1);

  expect(answer.isOk && answer.value.projects.map((project) => project.repoName)).toEqual([
    'rain-song',
  ]);
  expect(answer.isOk && answer.value.isKeptHere).toBe(true);
});

test('an empty page kept from before is not shown when Planet can not be reached', async () => {
  fakeServer({ '/allRepos': { data: [], meta: { page: 1, totalPages: 1 } } });
  await listProjects(SERVER, NEWEST, 1);
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')));

  expect(await listProjects(SERVER, NEWEST, 1)).toEqual({
    isOk: false,
    problem: 'problems.noAnswer',
  });
});

test('a list never seen offline says the server does not answer', async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')));

  expect(await listProjects(SERVER, NEWEST, 1)).toEqual({
    isOk: false,
    problem: 'problems.noAnswer',
  });
});

test('Track my project sends the save, its words and tags, and reads back the repo', async () => {
  const calls = fakeServer({ '/create': { success: true, repository: 'my-tune' } });
  const project = {
    repoName: 'My-tune',
    title: 'My tune',
    description: 'Drums',
    tags: ['beat', 'loop'],
    save: SAVE_BASE64,
    thumbnail: null,
  };

  const answer = await makeProject(SERVER, { project, sendId: 'send1' }, 't1');

  expect(answer).toEqual({ isOk: true, value: 'my-tune' });
  expect(calls[0]).toEqual({
    path: '/create',
    method: 'POST',
    body: {
      sendId: 'send1',
      repoName: 'My-tune',
      projectName: 'My tune',
      description: 'Drums',
      theme: 'beat,loop',
      projectData: SAVE_BASE64,
    },
    token: 't1',
  });
});

test("Save this moment is a PUT with the session's token and the commit message", async () => {
  const calls = fakeServer({ '/edit': { message: 'Project updated successfully' } });

  await saveVersion(
    SERVER,
    { repoName: 'my-tune', token: 't1' },
    { id: 'send1', save: SAVE_BASE64, message: 'Faster' },
  );

  expect(calls[0]).toEqual({
    path: '/edit',
    method: 'PUT',
    body: {
      sendId: 'send1',
      repoName: 'my-tune',
      projectData: SAVE_BASE64,
      commitMessage: 'Faster',
    },
    token: 't1',
  });
});

test.each([
  [401, 'problems.signIn'],
  [403, 'problems.wrongKey'],
  [404, 'problems.notFound'],
  [429, 'problems.tooMany'],
  [507, 'problems.full'],
  [500, 'problems.other'],
  [502, 'problems.noAnswer'],
  [504, 'problems.noAnswer'],
])('an answer with status %i says %s', async (status, problem) => {
  fakeServer({ '/edit': { status, json: { error: 'no' } } });

  const answer = await saveVersion(
    SERVER,
    { repoName: 'r', token: 't1' },
    { id: 'send1', save: '', message: 'm' },
  );

  expect(answer).toEqual({ isOk: false, problem });
});

test('with Planet off at the server, no call is made', async () => {
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  const off = {
    ...SERVER,
    checkFeature: () => Promise.resolve({ isOn: false as const, reason: 'featureOff' as const }),
  };

  expect(await fetchVersions(off, 'r')).toEqual({ isOk: false, problem: 'problems.off' });
  expect(fetch).not.toHaveBeenCalled();
});

test('the versions are read from the commits GitHub lists', async () => {
  const commit = { sha: 'a1', commit: { message: 'Faster', author: { date: '2026-12-02' } } };
  fakeServer({ '/commitHistory': [commit, { sha: 3 }] });

  expect(await fetchVersions(SERVER, 'my-tune')).toEqual({
    isOk: true,
    value: [{ sha: 'a1', message: 'Faster', created: '2026-12-02' }],
  });
});

test('a remix keeps its new repo, and its save decodes to the save file', async () => {
  const encoded = btoa(encodeURIComponent(JSON.stringify(SAVE_BASE64)));
  const calls = fakeServer({ '/fork': { repoName: 'fork-1', projectData: encoded } });

  const answer = await remixProject(SERVER, { repoName: 'rain-song', withHistory: false }, 't1');

  expect(calls[0]?.body).toEqual({ repositoryName: 'rain-song' });
  expect(answer.isOk && remixedToSave(answer.value.save)).toEqual(SAVE_BYTES);
});

test('a remix with history uses the history route', async () => {
  const calls = fakeServer({});

  await remixProject(SERVER, { repoName: 'rain-song', withHistory: true }, 't1');

  expect(calls[0]).toMatchObject({ path: '/forkHistory', body: { sourceRepo: 'rain-song' } });
});

test('a save that is not one of this app is never opened', () => {
  expect(remixedToSave(btoa(encodeURIComponent(JSON.stringify({ blocks: [] }))))).toBeUndefined();
  expect(remixedToSave('not base64!')).toBeUndefined();
});

test('a like sends this browser id once and reads back the count', async () => {
  const calls = fakeServer({ '/like': { repoName: 'rain-song', liked: true, likes: 4 } });

  const answer = await likeProject(SERVER, { repoName: 'rain-song', userId: 'u1', like: true });

  expect(answer).toEqual({ isOk: true, value: 4 });
  expect(calls[0]?.body).toEqual({ repoName: 'rain-song', userId: 'u1', like: true });
});

test('a picture that is not an image is never shown', async () => {
  vi.stubGlobal('fetch', () =>
    Promise.resolve(new Response('<html>', { headers: { 'content-type': 'text/html' } })),
  );

  expect(await fetchThumbnail(SERVER, 'rain-song')).toEqual({
    isOk: false,
    problem: 'problems.other',
  });
});
