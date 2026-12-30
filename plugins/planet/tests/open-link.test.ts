// @vitest-environment happy-dom
import type { FeatureCheck } from '../../server-check/services';
import { makeBaseStandIns } from '@rbs/kernel';
import type { WindowNotification } from '@rbs/kernel';
import { afterEach, expect, test, vi } from 'vitest';
import { readPlanetLink } from '../open-link';
import { findPlanet } from '../planet-state';
import { ADDRESS, SAVE_BASE64, SAVE_BYTES, fakeServer } from './show-planet';
import { startPlanet } from './start-planet';

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
  history.replaceState(null, '', '/');
});

const PLANET_ON: FeatureCheck = { isOn: true, address: ADDRESS };

// Starts Planet at a page address, and keeps what it opens and notifies.
async function startAt(search: string, check = PLANET_ON) {
  history.replaceState(null, '', `/${search}`);
  const opened: { bytes: Uint8Array; title: string }[] = [];
  const notes: WindowNotification[] = [];
  const play = vi.fn(() => Promise.resolve(true));
  const kernel = await startPlanet(check, {
    files: {
      ...makeBaseStandIns().files,
      saveFile: () => Promise.resolve(new Uint8Array()),
      readFile: () => Promise.resolve({ problem: 'damaged' }),
      openProject: (file) => {
        opened.push(file);
        return Promise.resolve(true);
      },
    },
    notify: (note) => notes.push(note),
    tools: { ...makeBaseStandIns().tools, play },
  });
  return { opened, notes, play, kernel };
}

test('a link names a Planet project by id or repo, in any case, and may ask to play it', () => {
  expect(readPlanetLink('?id=rain-song&run=true')).toEqual({
    repoName: 'rain-song',
    isPlaying: true,
  });
  expect(readPlanetLink('?REPO=rain-song&Run=True')).toEqual({
    repoName: 'rain-song',
    isPlaying: true,
  });
  expect(readPlanetLink('?id=rain-song')).toEqual({ repoName: 'rain-song', isPlaying: false });
  expect(readPlanetLink('?run=true')).toBeUndefined();
});

test('a link with an id opens that project from Planet and takes the link out of the address', async () => {
  fakeServer({ '/getProjectData': { content: SAVE_BASE64 } });

  const { opened } = await startAt('?id=rain-song&lang=x');

  await vi.waitFor(() => {
    expect(opened).toEqual([{ bytes: SAVE_BYTES, title: 'rain-song' }]);
  });
  expect(location.search).toBe('?lang=x');
});

test('a link that runs asks for one press of Play, since a browser plays sound only after a press', async () => {
  fakeServer({ '/getProjectData': { content: SAVE_BASE64 } });
  const { notes, play } = await startAt('?id=rain-song&run=true');

  await vi.waitFor(() => {
    expect(notes.map((note) => note.words)).toEqual(['Press Play to hear this project.']);
  });
  notes[0]?.action?.act();

  expect(play).toHaveBeenCalledOnce();
});

test('a link to a project Planet no longer has says so', async () => {
  fakeServer({});

  const { opened, notes } = await startAt('?id=gone');

  await vi.waitFor(() => {
    expect(notes.map((note) => [note.kind, note.words])).toEqual([
      ['warning', 'That project is not on Planet any more.'],
    ]);
  });
  expect(opened).toEqual([]);
});

test('a link that runs offers Play again once Home closes, since Home covers the window at first', async () => {
  fakeServer({ '/getProjectData': { content: SAVE_BASE64 } });
  const { notes, kernel } = await startAt('?id=rain-song&run=true');
  await vi.waitFor(() => {
    expect(notes).toHaveLength(1);
  });

  kernel.messages.send('app.homeClosed', {});
  kernel.messages.send('app.homeClosed', {});

  await vi.waitFor(() => {
    expect(notes.map((note) => note.words)).toEqual([
      'Press Play to hear this project.',
      'Press Play to hear this project.',
    ]);
  });
});

test('a link with no server says why it did not open', async () => {
  const { notes } = await startAt('?id=rain-song', {
    isOn: false,
    reason: 'noAddress',
  });
  await vi.waitFor(() => {
    expect(notes.map((note) => [note.kind, note.words])).toEqual([
      ['warning', "This link opens a project on Planet, but Planet isn't connected."],
    ]);
  });

  expect(notes[0]?.action).toBeUndefined();
});

test('a link Planet did not answer offers to try again, and that opens the project', async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')));
  const { opened, notes } = await startAt('?id=rain-song');
  await vi.waitFor(() => {
    expect(notes.map((note) => note.action?.words)).toEqual(['Try again']);
  });

  fakeServer({ '/getProjectData': { content: SAVE_BASE64 } });
  notes[0]?.action?.act();

  await vi.waitFor(() => {
    expect(opened).toEqual([{ bytes: SAVE_BYTES, title: 'rain-song' }]);
  });
});

test("a link to a project that is not shared offers to sign in, since it may be the person's own", async () => {
  fakeServer({ '/getProjectData': { status: 404, json: { error: 'not-shared' } } });
  const { notes, kernel } = await startAt('?id=rain-song');
  await vi.waitFor(() => {
    expect(notes.map((note) => note.action?.words)).toEqual(['Sign in']);
  });

  notes[0]?.action?.act();

  expect(findPlanet(kernel.apiFor('planet')).readSignIn()).not.toBeNull();
});
