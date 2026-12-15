// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { PlainValue, Project, ToolWindow } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import { PlanetView } from '../tools/planet-view';
import { startPlanet } from './start-planet';

const ADDRESS = 'http://localhost:8787';
const SHARED = { id: 'a1', title: 'Rain song', description: 'Drops', tags: ['loop'], remixes: 0 };
// The bytes every zip file starts with, which is all the app needs to hand on here.
const SAVE_BYTES = new Uint8Array([0x50, 0x4b, 3, 4]);
const SAVE_BASE64 = 'UEsDBA==';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

type Call = { path: string; body: unknown };

// A stand-in server: each path answers what the test gives, and every call is kept to check.
function fakeServer(answers: Record<string, PlainValue>): Call[] {
  const calls: Call[] = [];
  vi.stubGlobal('fetch', (url: string, options?: RequestInit) => {
    const path = url.slice(ADDRESS.length);
    const sent =
      typeof options?.body === 'string' ? (JSON.parse(options.body) as unknown) : undefined;
    calls.push({ path, body: sent });
    const answer = answers[path.split('?')[0] ?? ''];
    if (answer === undefined)
      return Promise.resolve(Response.json({ error: 'not-found' }, { status: 404 }));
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

function makeToolWindow(saved?: PlainValue) {
  const save = vi.fn();
  const toolWindow: ToolWindow = {
    openedFrom: undefined,
    mode: 'floating',
    saved,
    savedWork: undefined,
    saveWork: () => undefined,
    save,
    setUnsavedWork: () => undefined,
    close: () => undefined,
  };
  return { toolWindow, save };
}

// Opening a file changes which project is open, as the app does.
async function showPlanet(saved?: PlainValue) {
  let openId = 'p1';
  const openProject = vi.fn(() => {
    openId = 'p2';
    return Promise.resolve(true);
  });
  const kernel = await startPlanet(
    { isOn: true, address: ADDRESS },
    {
      saveFile: () => Promise.resolve(SAVE_BYTES),
      openProject,
      program: { read: () => projectWithId(openId), apply: vi.fn(), findSlotValues: () => [] },
    },
  );
  const { toolWindow, save } = makeToolWindow(saved);
  render(<PlanetView api={kernel.apiFor('planet')} toolWindow={toolWindow} />);
  return { openProject, save };
}

const LIST = { '/planet/projects': { projects: [SHARED], hasMore: false } };

test('with no server, the window says why and offers to try again', async () => {
  const kernel = await startPlanet({ isOn: false, reason: 'noAnswer' });
  const { toolWindow } = makeToolWindow();

  render(<PlanetView api={kernel.apiFor('planet')} toolWindow={toolWindow} />);

  expect(await screen.findByText('off because noAnswer')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
});

test('Explore lists the newest shared projects', async () => {
  const calls = fakeServer(LIST);
  await showPlanet();

  expect(await screen.findByRole('heading', { name: 'Rain song' })).toBeTruthy();
  expect(calls[0]?.path).toBe('/planet/projects?text=&tag=&order=newest&page=1');
});

test("Open hands the shared save file to the app's own open path", async () => {
  fakeServer({ ...LIST, '/planet/project': { ...SHARED, file: SAVE_BASE64 } });
  const { openProject } = await showPlanet();

  fireEvent.click(await screen.findByRole('button', { name: 'Open' }));

  expect(await screen.findByText('Opened.')).toBeTruthy();
  expect(openProject).toHaveBeenCalledWith({ bytes: SAVE_BYTES, title: 'Rain song' });
});

test('Cancel at "Replace or merge?" says nothing was opened', async () => {
  fakeServer({ ...LIST, '/planet/project': { ...SHARED, file: SAVE_BASE64 } });
  const { openProject } = await showPlanet();
  openProject.mockResolvedValueOnce(false);

  fireEvent.click(await screen.findByRole('button', { name: 'Open' }));

  expect(await screen.findByText('Nothing was opened.')).toBeTruthy();
});

test('Publish sends the save file and keeps the owner key in this browser', async () => {
  const calls = fakeServer({ ...LIST, '/planet/publish': { id: 'n1', ownerKey: 'secret' } });
  const { save } = await showPlanet();

  fireEvent.click(await screen.findByRole('button', { name: 'Publish this project…' }));
  await screen.findByText('It is shared with no picture.');
  expect(
    screen.getByText(/If this site's data is cleared, or you use another browser/),
  ).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Publish' }));

  expect(await screen.findByText('Published. It is in My projects.')).toBeTruthy();
  expect(calls.at(-1)?.body).toMatchObject({
    title: 'My tune',
    file: SAVE_BASE64,
    thumbnail: null,
  });
  expect(save).toHaveBeenLastCalledWith({
    mine: [{ id: 'n1', ownerKey: 'secret', title: 'My tune' }],
    remixOf: null,
  });
});

test('a project opened with Remix is published as a remix of it', async () => {
  const calls = fakeServer({
    ...LIST,
    '/planet/project': { ...SHARED, file: SAVE_BASE64 },
    '/planet/remix': { id: 'n2', ownerKey: 'secret' },
  });
  await showPlanet();

  fireEvent.click(await screen.findByRole('button', { name: 'Remix' }));
  await screen.findByText('Opened as your remix. Change it, then publish it.');
  fireEvent.click(screen.getByRole('button', { name: 'Publish this project…' }));
  expect(await screen.findByText('This is a remix of “Rain song”.')).toBeTruthy();
  await screen.findByText('It is shared with no picture.');
  fireEvent.click(screen.getByRole('button', { name: 'Publish' }));

  await screen.findByText('Published. It is in My projects.');
  expect(calls.at(-1)?.path).toBe('/planet/remix?id=a1');
});

test('Report asks first, then reports the project', async () => {
  const calls = fakeServer({ ...LIST, '/planet/report': { ok: true } });
  await showPlanet();

  fireEvent.click(await screen.findByRole('button', { name: 'Report…' }));
  fireEvent.click(screen.getByRole('button', { name: 'Report' }));

  expect(await screen.findByText('Reported. Thank you.')).toBeTruthy();
  expect(calls.at(-1)?.path).toBe('/planet/report?id=a1');
});

test('Delete in My projects uses the owner key, then forgets the project', async () => {
  const calls = fakeServer({ ...LIST, '/planet/delete': { ok: true } });
  const mine = [{ id: 'n1', title: 'My tune', ownerKey: 'secret' }];
  const { save } = await showPlanet({ mine, remixOf: null });

  fireEvent.click(await screen.findByRole('button', { name: 'My projects' }));
  fireEvent.click(screen.getByRole('button', { name: 'Delete…' }));
  fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

  expect(await screen.findByText('Deleted from Planet.')).toBeTruthy();
  expect(calls.at(-1)).toEqual({ path: '/planet/delete?id=n1', body: { ownerKey: 'secret' } });
  expect(save).toHaveBeenLastCalledWith({ mine: [], remixOf: null });
});

test('a problem the server names is said in plain words', async () => {
  vi.stubGlobal('fetch', () =>
    Promise.resolve(Response.json({ error: 'too-many' }, { status: 429 })),
  );
  await showPlanet();

  expect(await screen.findByText('Too many at once. Wait a while, then try again.')).toBeTruthy();
});

test('a full Planet is said in plain words when publishing', async () => {
  fakeServer(LIST);
  await showPlanet();
  vi.stubGlobal('fetch', () =>
    Promise.resolve(Response.json({ error: 'planet-full' }, { status: 507 })),
  );

  fireEvent.click(await screen.findByRole('button', { name: 'Publish this project…' }));
  await screen.findByText('It is shared with no picture.');
  fireEvent.click(screen.getByRole('button', { name: 'Publish' }));

  expect(
    await screen.findByText('Planet is full for now. Ask whoever runs the server to make room.'),
  ).toBeTruthy();
});

test('Show more leaves out a project the first page already showed', async () => {
  const second = { ...SHARED, id: 'a2', title: 'Square spiral' };
  vi.stubGlobal('fetch', (url: string) => {
    const isFirst = url.endsWith('page=1');
    const projects = isFirst ? [SHARED] : [SHARED, second];
    return Promise.resolve(Response.json({ projects, hasMore: isFirst }));
  });
  await showPlanet();

  fireEvent.click(await screen.findByRole('button', { name: 'Show more' }));

  expect(await screen.findByRole('heading', { name: 'Square spiral' })).toBeTruthy();
  expect(screen.getAllByRole('heading', { name: 'Rain song' })).toHaveLength(1);
});

test("an older search that answers late does not replace a newer search's projects", async () => {
  let answerSlowSearch: () => void = () => undefined;
  vi.stubGlobal('fetch', (url: string) => {
    const old = { ...SHARED, id: 'a3', title: 'Old tune' };
    const projects = url.includes('text=fast')
      ? [{ ...SHARED, id: 'a2', title: 'Square spiral' }]
      : [SHARED];
    if (!url.includes('text=slow'))
      return Promise.resolve(Response.json({ projects, hasMore: false }));
    return new Promise((resolve) => {
      answerSlowSearch = () => {
        resolve(Response.json({ projects: [old], hasMore: false }));
      };
    });
  });
  await showPlanet();
  await screen.findByRole('heading', { name: 'Rain song' });
  const search = (words: string) => {
    fireEvent.change(screen.getByLabelText('Words'), { target: { value: words } });
    fireEvent.click(screen.getByRole('button', { name: 'Find' }));
  };

  search('slow');
  search('fast');
  await screen.findByRole('heading', { name: 'Square spiral' });
  await act(async () => {
    answerSlowSearch();
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

  expect(screen.queryByRole('heading', { name: 'Old tune' })).toBeNull();
  expect(screen.getByRole('heading', { name: 'Square spiral' })).toBeTruthy();
});
