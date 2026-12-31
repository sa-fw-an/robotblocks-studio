// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { ServerCheckService } from '../../server-check/services';
import { syncDrafts } from '../draft-sync';
import { MOST_WAITING_VERSIONS, openDraftStorage } from '../offline-drafts';
import type { Draft, DraftStorage } from '../offline-drafts';
import { makeFakeDraftsDb } from './fake-drafts-db';
import { addMine, newMine } from '../planet-memory';
import { findPlanet } from '../planet-state';
import type { PlanetState } from '../planet-state';
import { ADDRESS, SAVE_BASE64, SIGNED_IN, fakeServer } from './show-planet';
import { startPlanet } from './start-planet';

const SERVER: ServerCheckService = {
  checkFeature: () => Promise.resolve({ isOn: true, address: ADDRESS }),
  watchFeature: () => () => undefined,
  whyOff: (reason) => reason,
  call: () => Promise.resolve({ isOk: false, error: 'no-answer' }),
};

const NEW_PROJECT = {
  repoName: 'my-tune',
  title: 'My tune',
  description: '',
  tags: [],
  save: SAVE_BASE64,
  thumbnail: null,
};

let drafts: DraftStorage;
let planet: PlanetState;

beforeEach(async () => {
  const kernel = await startPlanet({ isOn: true, address: ADDRESS });
  planet = findPlanet(kernel.apiFor('planet'));
  drafts = await planet.openDrafts();
  planet.remember((memory) => ({ ...memory, account: SIGNED_IN }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

function version(id: string, repoName: string, created: string): Draft {
  return { kind: 'version', id, repoName, created, message: `Saved ${id}`, save: SAVE_BASE64 };
}

test('drafts are listed oldest first', async () => {
  await drafts.add(version('b', 'r', '2026-12-02'));
  await drafts.add(version('a', 'r', '2026-12-01'));

  expect((await drafts.list()).map((draft) => draft.id)).toEqual(['a', 'b']);
});

test('a draft is kept after the browser closed the database by itself', async () => {
  const { indexedDB, database } = makeFakeDraftsDb();
  vi.stubGlobal('indexedDB', indexedDB);
  const storage = await openDraftStorage();
  database.isClosed = true;

  expect(await storage.add(version('a', 'r', '2026-12-01'))).toBe(true);
  expect(await storage.list()).toHaveLength(1);
});

test('a project may have only a few versions waiting; one more is not kept', async () => {
  for (let index = 0; index < MOST_WAITING_VERSIONS; index += 1) {
    expect(
      await drafts.add(version(`v${String(index)}`, 'r', `2026-12-0${String(index + 1)}`)),
    ).toBe(true);
  }

  expect(await drafts.add(version('extra', 'r', '2026-12-09'))).toBe(false);
  expect(await drafts.add(version('other', 'r2', '2026-12-09'))).toBe(true);
});

test('a project waiting offline is made, then its versions go in the order they were saved', async () => {
  planet.remember((memory) =>
    addMine(memory, newMine({ repoName: 'waiting-1', title: 'My tune', account: null }, 'p1')),
  );
  await drafts.add({
    kind: 'make',
    id: 'm',
    repoName: 'waiting-1',
    created: '2026-12-01',
    project: NEW_PROJECT,
  });
  await drafts.add(version('v1', 'waiting-1', '2026-12-02'));
  await drafts.add(version('v2', 'waiting-1', '2026-12-03'));
  const calls = fakeServer({
    '/create': { success: true, repository: 'my-tune' },
    '/edit': { message: 'ok' },
  });

  planet.showTimeTravel('waiting-1');

  const { sent } = await syncDrafts({ server: SERVER, planet, drafts });

  expect(planet.readPicked()).toBe('my-tune');
  expect(sent).toBe(3);
  expect(calls.map((call) => call.path)).toEqual(['/create', '/edit', '/edit']);
  expect(calls.map((call) => (call.body as { commitMessage?: string }).commitMessage)).toEqual([
    undefined,
    'Saved v1',
    'Saved v2',
  ]);
  expect(planet.readMemory().mine[0]).toMatchObject({ repoName: 'my-tune', account: 'ana' });
  expect(await drafts.list()).toEqual([]);
});

test('when one version fails, the rest of its project wait, and other projects still go', async () => {
  planet.remember((memory) =>
    addMine(
      addMine(memory, newMine({ repoName: 'a', title: 'A', account: 'ana' }, null)),
      newMine({ repoName: 'b', title: 'B', account: 'ana' }, null),
    ),
  );
  await drafts.add(version('a1', 'a', '2026-12-01'));
  await drafts.add(version('a2', 'a', '2026-12-02'));
  await drafts.add(version('b1', 'b', '2026-12-03'));
  let edits = 0;
  vi.stubGlobal('fetch', () => {
    edits += 1;
    return Promise.resolve(Response.json({}, { status: edits === 1 ? 500 : 200 }));
  });

  const { sent } = await syncDrafts({ server: SERVER, planet, drafts });

  expect(sent).toBe(1);
  expect((await drafts.list()).map((draft) => draft.id)).toEqual(['a1', 'a2']);
});

test('a project that went back to a draft is at the newest version once the draft is sent', async () => {
  planet.remember((memory) =>
    addMine(memory, {
      ...newMine({ repoName: 'a', title: 'A', account: 'ana' }, 'p1'),
      here: 'a1',
    }),
  );
  await drafts.add(version('a1', 'a', '2026-12-01'));
  fakeServer({ '/edit': { message: 'ok' } });

  await syncDrafts({ server: SERVER, planet, drafts });

  expect(planet.readMemory().mine[0]?.here).toBeNull();
});

test('signed out, drafts wait, and none is sent', async () => {
  planet.remember((memory) => ({ ...memory, account: null }));
  await drafts.add(version('a1', 'a', '2026-12-01'));
  const calls = fakeServer({ '/edit': { message: 'ok' } });

  expect(await syncDrafts({ server: SERVER, planet, drafts })).toEqual({ sent: 0 });
  expect(calls).toEqual([]);
  expect(await drafts.list()).toHaveLength(1);
});

test("another person's draft is never sent as mine", async () => {
  planet.remember((memory) =>
    addMine(memory, newMine({ repoName: 'b', title: 'B', account: 'ben' }, null)),
  );
  await drafts.add(version('b1', 'b', '2026-12-01'));
  const calls = fakeServer({ '/edit': { message: 'ok' } });

  await syncDrafts({ server: SERVER, planet, drafts });

  expect(calls).toEqual([]);
  expect(await drafts.list()).toHaveLength(1);
});

test('a project tracked offline by another person waits until they sign in', async () => {
  const make = { kind: 'make' as const, repoName: 'waiting-1', project: NEW_PROJECT };
  await drafts.add({ ...make, id: 'm', created: '2026-12-01', username: 'ana' });
  const calls = fakeServer({ '/create': { success: true, repository: 'my-tune' } });

  planet.remember((memory) => ({ ...memory, account: { username: 'ben', token: 't2' } }));
  await syncDrafts({ server: SERVER, planet, drafts });
  expect(calls).toEqual([]);

  planet.remember((memory) => ({ ...memory, account: SIGNED_IN }));
  expect(await syncDrafts({ server: SERVER, planet, drafts })).toEqual({ sent: 1 });
});

test('a draft refused because the session ended is kept, and the session is forgotten', async () => {
  planet.remember((memory) =>
    addMine(memory, newMine({ repoName: 'a', title: 'A', account: 'ana' }, null)),
  );
  await drafts.add(version('a1', 'a', '2026-12-01'));
  fakeServer({ '/edit': { status: 401, json: { error: 'sign-in' } } });

  await syncDrafts({ server: SERVER, planet, drafts });

  expect(await drafts.list()).toHaveLength(1);
  expect(planet.readMemory().account).toEqual({ username: 'ana', token: null });
});

test('two open tabs send a waiting project once', async () => {
  const otherTab = await startPlanet({ isOn: true, address: ADDRESS });
  const otherPlanet = findPlanet(otherTab.apiFor('planet'));
  await drafts.add({
    kind: 'make',
    id: 'm',
    repoName: 'waiting-1',
    created: '2026-12-01',
    project: NEW_PROJECT,
  });
  const calls = fakeServer({ '/create': { success: true, repository: 'my-tune' } });

  await Promise.all([
    syncDrafts({ server: SERVER, planet, drafts }),
    syncDrafts({ server: SERVER, planet: otherPlanet, drafts }),
  ]);

  expect(calls.map((call) => call.path)).toEqual(['/create']);
});
