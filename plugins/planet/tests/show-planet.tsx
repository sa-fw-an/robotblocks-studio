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
/** A shared project as the server lists it. */
export const SHARED = {
  id: 'a1',
  title: 'Rain song',
  description: 'Drops',
  tags: ['loop'],
  remixes: 0,
  versions: 2,
  created: '2026-12-01T10:00:00.000Z',
  updated: '2026-12-01T10:00:00.000Z',
};
// The bytes every zip file starts with, which is all the app needs to hand on here.
export const SAVE_BYTES = new Uint8Array([0x50, 0x4b, 3, 4]);
export const SAVE_BASE64 = 'UEsDBA==';
/** The server's answer to the newest list. */
export const LIST = { '/planet/projects': { projects: [SHARED], hasMore: false } };

/** One call the stand-in server got. */
export type Call = { path: string; body: unknown };

/** A stand-in server: each path answers what the test gives, and every call is kept to check. */
export function fakeServer(answers: Record<string, PlainValue>): Call[] {
  const calls: Call[] = [];
  vi.stubGlobal('fetch', (url: string, options?: RequestInit) => {
    const path = url.slice(ADDRESS.length);
    const sent =
      typeof options?.body === 'string' ? (JSON.parse(options.body) as unknown) : undefined;
    calls.push({ path, body: sent });
    const answer = answers[path.split('?')[0] ?? ''];
    if (answer === undefined) {
      return Promise.resolve(Response.json({ error: 'not-found' }, { status: 404 }));
    }
    return Promise.resolve(Response.json(answer));
  });
  return calls;
}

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

/** Starts Planet with project `p1` open and shows its piece view at `shown`. Opening a file opens `p2`, as the app does. */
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
  render(<PlanetPiece api={api} />);
  act(() => {
    findPlanet(api).show(shown);
  });
  return { api, openProject: opener, notify };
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
