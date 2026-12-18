import { act, render } from '@testing-library/react';
import type { PlainValue, Project } from '@rbs/plugin-api';
import { vi } from 'vitest';
import type { SavePointsRestoreService } from '../../save-points/services';
import { findPlanet } from '../planet-state';
import type { Shown } from '../planet-state';
import { PlanetPiece } from '../tools/planet-piece';
import { startPlanet } from './start-planet';

/** The server address the tests' server-check says Planet is on at. */
export const ADDRESS = 'http://localhost:8787';
/** Where Planet's routes start at that address. */
const ROUTES = `${ADDRESS}/api/github`;
/** A project on Planet as the server lists it. */
export const ROW = {
  repoName: 'rain-song',
  projectName: 'Rain song',
  description: 'Drops',
  theme: 'loop,calm',
  creatorName: 'Ana',
  likes: 3,
  downloads: 7,
  hasThumbnail: 0,
  visible: 1,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
};
// The bytes every zip file starts with, which is all the app needs to hand on here.
export const SAVE_BYTES = new Uint8Array([0x50, 0x4b, 3, 4]);
export const SAVE_BASE64 = 'UEsDBA==';
/** One page of projects, as `/allRepos` answers. */
export const LIST = {
  '/allRepos': { data: [ROW], meta: { page: 1, limit: 24, total: 1, totalPages: 1 } },
  '/tagManifest': { success: true, data: {} },
};

/** One call the stand-in server got. */
export type Call = { path: string; method: string; body: unknown };

/** What a stand-in route answers: a JSON value, or a status and a JSON value. */
export type Answer = PlainValue | { status: number; json: PlainValue };

function isWithStatus(answer: Answer): answer is { status: number; json: PlainValue } {
  return typeof answer === 'object' && answer !== null && 'status' in answer && 'json' in answer;
}

/** A stand-in server: each route path answers what the test gives, and every call is kept to check. */
export function fakeServer(answers: Record<string, Answer>): Call[] {
  const calls: Call[] = [];
  vi.stubGlobal('fetch', (url: string, options?: RequestInit) => {
    const path = url.slice(ROUTES.length);
    const sent =
      typeof options?.body === 'string' ? (JSON.parse(options.body) as unknown) : undefined;
    calls.push({ path, method: options?.method ?? 'GET', body: sent });
    const answer = answers[path.split('?')[0] ?? ''];
    if (answer === undefined) {
      return Promise.resolve(Response.json({ error: 'Not found' }, { status: 404 }));
    }
    if (isWithStatus(answer))
      return Promise.resolve(Response.json(answer.json, { status: answer.status }));
    return Promise.resolve(Response.json(answer));
  });
  return calls;
}

/** A project with this id, as the app holds it. */
function projectWithId(id: string): Project {
  const project = { format: 1, id, title: 'My tune', created: '', modified: '', app: '' };
  return {
    ...project,
    plugins: [],
    settings: {},
    pluginData: {},
    assets: [],
    stacks: [],
    blocks: {},
  };
}

type ShowOptions = { shown?: Shown; restore?: SavePointsRestoreService };

/** Starts Planet with project `p1` open and shows its piece view at `shown`. Opening a file opens `p2`, as the app does.
 * How it works counts as seen, so it doesn't open over the page. */
export async function showPlanet({ shown = 'explore', restore }: ShowOptions = {}) {
  let openProject = projectWithId('p1');
  const opener = vi.fn(() => {
    openProject = projectWithId('p2');
    return Promise.resolve(true);
  });
  const notify = vi.fn();
  const kernel = await startPlanet(
    { isOn: true, address: ADDRESS },
    {
      files: {
        saveFile: () => Promise.resolve(SAVE_BYTES),
        readFile: vi.fn(),
        openProject: opener,
      },
      program: { read: () => openProject, apply: vi.fn(), findSlotValues: () => [] },
      notify,
    },
    restore,
  );
  const api = kernel.apiFor('planet');
  const planet = findPlanet(api);
  planet.remember((memory) => ({ ...memory, hasSeenTutorial: true }));
  render(<PlanetPiece api={api} />);
  act(() => {
    planet.show(shown);
  });
  return { api, planet, openProject: opener, notify };
}

/** What Planet keeps in this browser's local storage now. */
export function storedMemory(): unknown {
  const key = Object.keys(localStorage).find((name) => name.startsWith('robotblocks-planet:'));
  return key === undefined ? undefined : JSON.parse(localStorage.getItem(key) ?? 'null');
}

/** Puts what Planet keeps in local storage before it starts. */
export function storeMemory(memory: PlainValue): void {
  localStorage.setItem(
    `robotblocks-planet:${new URL('./', location.href).pathname}`,
    JSON.stringify(memory),
  );
}

/** A project of mine as Planet keeps it, tracking the open project `p1`. */
export const TRACKED = {
  repoName: 'my-tune',
  title: 'My tune',
  ownerKey: 'secret',
  project: 'p1',
  remixedFrom: null,
  isShown: false,
  here: null,
  recent: [],
};
