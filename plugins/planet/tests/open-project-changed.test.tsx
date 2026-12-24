// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { ServerCheckService } from '../../server-check/services';
import { changeMine } from '../planet-memory';
import { goBackTask } from '../tools/version-tasks';
import {
  SAVE_BASE64,
  SIGNED_IN,
  TRACKED,
  fakeServer,
  projectWithId,
  saveMomentInTimeTravel,
  showPlanet,
  storeMemory,
  travelPanel,
} from './show-planet';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
});

const versionOf = (sha: string, message: string) => ({
  sha,
  commit: { message, author: { date: '2026-12-03T10:00:00Z' } },
});
const ANSWERS = {
  '/commitHistory': [versionOf('s2', 'Newest'), versionOf('s1', 'Older')],
  '/getProjectDataAtCommit': SAVE_BASE64,
  '/openPR': [],
};
const REMIX = { ...TRACKED, remixedFrom: { repoName: 'rain-song', title: 'Rain song' } };

test('going back changes nothing when another project was opened while the moment was fetched', async () => {
  storeMemory({ account: SIGNED_IN, mine: [{ ...TRACKED, here: 's2' }] });
  fakeServer(ANSWERS);
  const restore = vi.fn(() => Promise.resolve(undefined));
  const { planet, openOther } = await showPlanet({ shown: 'mine', restore: { restore } });
  const moment = { sha: 's1', message: 'Older', created: '' };
  const row = await within(travelPanel()).findByRole('button', { name: /^Go back to “Older”/ });

  fireEvent.click(row);
  const goAnyway = screen.queryByRole('button', { name: 'Go back without saving' });
  if (goAnyway !== null) fireEvent.click(goAnyway);
  openOther('p2');

  expect(await screen.findByText('Another project is open now, so nothing changed.')).toBeTruthy();
  expect(restore).not.toHaveBeenCalled();
  expect(planet.readMemory().mine[0]?.here).not.toBe(moment.sha);
});

test('a moment named while its project was made on Planet goes to the project’s real name', async () => {
  const waiting = { ...TRACKED, repoName: 'waiting-1', account: null };
  storeMemory({ account: SIGNED_IN, mine: [waiting] });
  const calls = fakeServer({ ...ANSWERS, '/edit': { message: 'ok', sha: 's3' } });
  const { planet } = await showPlanet({ shown: 'mine' });
  fireEvent.click(within(travelPanel()).getByRole('button', { name: 'Save this moment…' }));
  fireEvent.change(screen.getByLabelText('What did you change?'), { target: { value: 'Faster' } });

  act(() => {
    planet.remember((memory) =>
      changeMine(memory, 'waiting-1', (mine) => ({ ...mine, repoName: 'song', account: 'ana' })),
    );
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save moment' }));

  await vi.waitFor(() => {
    expect(calls.find((call) => call.path === '/edit')?.body).toMatchObject({ repoName: 'song' });
  });
});

test('after a save, the project is at the version it made, whatever another device saves next', async () => {
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
  fakeServer({ ...ANSWERS, '/edit': { message: 'ok', sha: 's1' } });
  const { planet } = await showPlanet({ shown: 'mine' });
  await saveMomentInTimeTravel('Older');

  await vi.waitFor(() => {
    expect(planet.readMemory().mine[0]?.here).toBe('s1');
  });
});

test('a remix that is not open can not offer its changes', async () => {
  storeMemory({ account: SIGNED_IN, mine: [{ ...REMIX, project: 'p9' }] });
  fakeServer(ANSWERS);
  await showPlanet({ shown: 'mine' });

  expect(within(travelPanel()).queryByRole('button', { name: 'Offer my changes…' })).toBeNull();
});

test('going back to a draft that went to Planet meanwhile notes the version it became', async () => {
  const waiting = { ...TRACKED, repoName: 'waiting-1', account: null };
  storeMemory({ account: SIGNED_IN, mine: [waiting] });
  const restore = vi.fn(() => Promise.resolve(undefined));
  const { api, planet } = await showPlanet({ shown: 'mine', restore: { restore } });
  const draft = {
    kind: 'version' as const,
    id: 'd1',
    repoName: 'waiting-1',
    created: '',
    message: 'On the bus',
    save: SAVE_BASE64,
  };
  planet.remember((memory) =>
    changeMine(memory, 'waiting-1', (mine) => ({ ...mine, repoName: 'song', account: 'ana' })),
  );
  planet.sentDrafts.set('d1', 's7');

  const server = api.services.get<ServerCheckService>('server-check');
  await goBackTask({ api, planet, server }, waiting, { kind: 'draft', draft });

  expect(planet.readMemory().mine[0]).toMatchObject({ repoName: 'song', here: 's7' });
});

test('signed out, opening a project of mine that is not shared asks to sign in', async () => {
  storeMemory({
    account: { username: 'ana', token: null },
    mine: [{ ...TRACKED, project: 'p9' }],
  });
  fakeServer({ ...ANSWERS, '/getProjectData': { status: 404, json: { error: 'not-shared' } } });
  await showPlanet({ shown: 'mine' });

  fireEvent.click(within(travelPanel()).getByRole('button', { name: 'Open' }));

  expect(await screen.findByRole('dialog', { name: 'Sign in to Planet' })).toBeTruthy();
});

test('Undo after going back puts You are here back too', async () => {
  storeMemory({ account: SIGNED_IN, mine: [{ ...TRACKED, here: 's1' }] });
  fakeServer(ANSWERS);
  const { planet, undoTo } = await showPlanet({ shown: 'menu' });
  planet.places.note(projectWithId('p1'), null);

  await undoTo(projectWithId('p1'));

  expect(planet.readMemory().mine[0]?.here).toBeNull();
});

const withTempo = (tempo: number) => ({ ...projectWithId('p1'), settings: { music: { tempo } } });

test('Undo and Redo over two Go backs move You are here each time', async () => {
  storeMemory({ account: SIGNED_IN, mine: [{ ...TRACKED, here: 's1' }] });
  fakeServer(ANSWERS);
  const { planet, undoTo } = await showPlanet({ shown: 'menu' });
  planet.places.note(withTempo(130), 's3');
  planet.places.note(withTempo(120), 's2');
  planet.places.note(withTempo(110), 's1');
  const here = () => planet.readMemory().mine[0]?.here;

  const seen = [];
  for (const tempo of [120, 130, 120, 110]) {
    await undoTo(withTempo(tempo));
    seen.push(here());
  }

  expect(seen).toEqual(['s2', 's3', 's2', 's1']);
});

test('Undo back to a moment that waited, and went to Planet since, is at the version it became', async () => {
  storeMemory({ account: SIGNED_IN, mine: [{ ...TRACKED, here: 's1' }] });
  fakeServer(ANSWERS);
  const { planet, undoTo } = await showPlanet({ shown: 'menu' });
  planet.places.noteSaved(withTempo(120), 'd1');
  planet.sentDrafts.set('d1', 's2');

  await undoTo(withTempo(120));

  expect(planet.readMemory().mine[0]?.here).toBe('s2');
});

test('once a newer moment is saved, Undo past it does not call the work before it the newest', async () => {
  storeMemory({ account: SIGNED_IN, mine: [{ ...TRACKED, here: 's2' }] });
  fakeServer(ANSWERS);
  const { planet, undoTo } = await showPlanet({ shown: 'menu' });
  planet.places.note(withTempo(110), null);
  planet.places.noteSaved(withTempo(120), 's2');

  await undoTo(withTempo(110));

  expect(planet.readMemory().mine[0]?.here).toBe('s2');
});
