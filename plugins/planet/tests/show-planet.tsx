import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { makeBaseStandIns } from '@rbs/kernel';
import type { BaseParts, Kernel } from '@rbs/kernel';
import type { PlainValue, PluginApi, Project } from '@rbs/plugin-api';
import { expect, vi } from 'vitest';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';
import type { QrCodeService } from '../../qr-code/services';
import type { SavePointsRestoreService } from '../../save-points/services';
import type { FeatureCheck } from '../../server-check/services';
import { findPlanet } from '../planet-state';
import type { Shown } from '../shown-screens';
import { PlanetPiece } from '../tools/planet-piece';
import { makeCheck, startPlanet } from './start-planet';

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

/** One call the stand-in server got, with the session's token when it came with one. */
export type Call = { path: string; method: string; body: unknown; token?: string };

/** What a stand-in route answers: a JSON value, or a status and a JSON value. */
export type Answer = PlainValue | { status: number; json: PlainValue };

function isWithStatus(answer: Answer): answer is { status: number; json: PlainValue } {
  return typeof answer === 'object' && answer !== null && 'status' in answer && 'json' in answer;
}

function callOf(path: string, options: RequestInit | undefined): Call {
  const body =
    typeof options?.body === 'string' ? (JSON.parse(options.body) as unknown) : undefined;
  const call = { path, method: options?.method ?? 'GET', body };
  const token = new Headers(options?.headers).get('authorization')?.replace('Bearer ', '');
  return token === undefined ? call : { ...call, token };
}

/** A stand-in server: each route path answers what the test gives, and every call is kept to check. */
export function fakeServer(answers: Record<string, Answer>): Call[] {
  const calls: Call[] = [];
  vi.stubGlobal('fetch', (url: string, options?: RequestInit) => {
    const path = url.slice(ROUTES.length);
    calls.push(callOf(path, options));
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

/** Stands in for a page where every picture is in view as soon as it is drawn. */
export function putAllInView(): void {
  class SeenAtOnce {
    constructor(private tell: (entries: { isIntersecting: boolean }[]) => void) {}
    observe = () => {
      this.tell([{ isIntersecting: true }]);
    };
    disconnect = () => undefined;
  }
  vi.stubGlobal('IntersectionObserver', SeenAtOnce);
}

/** A project with this id, as the app holds it. */
export function projectWithId(id: string): Project {
  return { ...EMPTY_PROJECT, id, title: 'My tune' };
}

type ShowOptions = {
  shown?: Exclude<Shown, 'playlist'>;
  restore?: SavePointsRestoreService;
  showQrCode?: QrCodeService['show'];
  check?: FeatureCheck;
  // How the app reads and draws a project that is not open.
  files?: Partial<BaseParts['files']>;
  // An older server has no playlists.
  hasPlaylists?: boolean;
  // Whether the person answers Merge when a file opens.
  isMerged?: boolean;
};

function fakeConnection(hasPlaylists: boolean): BaseParts['server'] {
  const features = hasPlaylists ? ['planet', 'planet-playlists'] : ['planet'];
  const connection = { kind: 'connected', features } as const;
  return {
    address: () => ADDRESS,
    connection: () => connection,
    watchConnection: () => () => undefined,
  };
}

const PLANET_ON: FeatureCheck = { isOn: true, address: ADDRESS };

// How it works counts as seen, so it doesn't open over the page.
function drawAt(api: PluginApi, shown: Exclude<Shown, 'playlist'>) {
  const planet = findPlanet(api);
  planet.remember((memory) => ({ ...memory, hasSeenTutorial: true }));
  render(<PlanetPiece api={api} />);
  act(() => {
    planet.show(shown);
  });
  return planet;
}

// Opening a file, as the app does it: the open project keeps its id, and only Replace sends the message.
function makeOpener(open: Project, isMerged: boolean) {
  const app: { open: Project; tellReplaced?: (id: string) => void } = { open };
  const opener = vi.fn(() => {
    app.open = { ...app.open };
    if (!isMerged) app.tellReplaced?.(app.open.id);
    return Promise.resolve(true);
  });
  return { app, opener };
}

function makeChanges(app: { open: Project }, kernel: Pick<Kernel, 'messages'>) {
  return {
    // Opens another project, as Home does.
    openOther: (id: string) => {
      app.open = projectWithId(id);
    },
    // Undo or Redo, as the app does it: the project is as it was, then the message goes out.
    undoTo: async (project: Project) => {
      app.open = project;
      kernel.messages.send('program.changed', { source: 'undo' });
      await act(() => Promise.resolve());
    },
  };
}

function fakeFiles(): BaseParts['files'] {
  return {
    ...makeBaseStandIns().files,
    saveFile: () => Promise.resolve(SAVE_BYTES),
    readFile: () => Promise.resolve({ problem: 'files.notOurs' }),
  };
}

type OptionalPlugin = { plugin: string; services: Record<string, object> };

function optionalPlugins(restore: SavePointsRestoreService | undefined): OptionalPlugin[] {
  if (restore === undefined) return [];
  return [{ plugin: 'save-points', services: { 'save-points.restore': restore } }];
}

/** Starts Planet with project `p1` open and shows its piece view at `shown`. */
export async function showPlanet({
  shown = 'explore',
  restore,
  showQrCode,
  check = PLANET_ON,
  files,
  hasPlaylists = false,
  isMerged = false,
}: ShowOptions = {}) {
  const { app, opener } = makeOpener(projectWithId('p1'), isMerged);
  const [notify, announce] = [vi.fn(), vi.fn()];
  const planetCheck = makeCheck(check);
  const kernel = await startPlanet(
    planetCheck,
    {
      files: { ...fakeFiles(), openProject: opener, ...files },
      program: { read: () => app.open, apply: vi.fn(), findSlotValues: () => [] },
      notify,
      announce,
      server: fakeConnection(hasPlaylists),
    },
    optionalPlugins(restore),
    showQrCode,
  );
  app.tellReplaced = (id) => {
    kernel.messages.send('app.projectReplaced', { id });
  };
  const api = kernel.apiFor('planet');
  const planet = drawAt(api, shown);
  const changeCheck = planetCheck.change;
  return {
    api,
    planet,
    openProject: opener,
    ...makeChanges(app, kernel),
    notify,
    announce,
    changeCheck,
  };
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

/** Ana, signed in, as Planet keeps it. */
export const SIGNED_IN = { username: 'ana', token: 't1' };

/** A project of mine as Planet keeps it, tracking the open project `p1`. */
export const TRACKED = {
  repoName: 'my-tune',
  title: 'My tune',
  account: 'ana',
  ownerKey: null,
  project: 'p1',
  remixedFrom: null,
  isShown: false,
  offers: 0,
  here: null,
  taking: null,
  recent: [],
};

/** The Time travel panel of My projects. */
export function travelPanel(): HTMLElement {
  return screen.getByRole('complementary', { name: 'Time travel' });
}

/** Saves the open project as a moment from Time travel, and waits until that is done. */
export async function saveMomentInTimeTravel(message: string): Promise<void> {
  fireEvent.click(within(travelPanel()).getByRole('button', { name: 'Save this moment…' }));
  fireEvent.change(screen.getByLabelText('What did you change?'), { target: { value: message } });
  fireEvent.click(screen.getByRole('button', { name: 'Save moment' }));
  await vi.waitFor(() => {
    expect(screen.queryByText('Working…')).toBeNull();
  });
}
