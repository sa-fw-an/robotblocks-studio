// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { FeatureCheck } from '../../server-check/services';
import { ADDRESS, LIST, fakeServer, showPlanet } from './show-planet';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
});

const PLANET_ON: FeatureCheck = { isOn: true, address: ADDRESS };
const NO_ADDRESS: FeatureCheck = { isOn: false, reason: 'noAddress' };

test('with no server, Explore says Planet is not connected, with nothing to press', async () => {
  await showPlanet({ check: NO_ADDRESS });

  expect(await screen.findByRole('heading', { name: "Planet isn't connected" })).toBeTruthy();
  expect(screen.queryByText('No projects found')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Most liked' })).toBeNull();
  expect(within(screen.getByRole('alert')).queryByRole('button')).toBeNull();
});

test('a server that runs without Planet says so', async () => {
  await showPlanet({ check: { isOn: false, reason: 'featureOff' } });

  expect(await screen.findByRole('heading', { name: 'This server has no Planet' })).toBeTruthy();
  expect(within(screen.getByRole('alert')).queryByRole('button')).toBeNull();
});

test('a failed list says so, and Try again asks for it again', async () => {
  fakeServer({ '/allRepos': { status: 500, json: {} } });
  await showPlanet();
  const tryAgain = await screen.findByRole('button', { name: 'Try again' });
  expect(screen.getByRole('alert').textContent).toContain('Something went wrong on the server.');

  fakeServer(LIST);
  fireEvent.click(tryAgain);

  expect(await screen.findByRole('button', { name: /Rain song/ })).toBeTruthy();
  expect(document.activeElement).toBe(screen.getByRole('dialog', { name: 'Planet' }));
});

test('offline, Explore says this computer is offline', async () => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  await showPlanet({ check: { isOn: false, reason: 'noAnswer' } });

  expect(await screen.findByRole('heading', { name: 'You are offline' })).toBeTruthy();
});

test('Explore asks again by itself when the server comes back', async () => {
  fakeServer(LIST);
  const { changeCheck } = await showPlanet({ check: { isOn: false, reason: 'noAnswer' } });
  await screen.findByRole('button', { name: 'Try again' });

  act(() => {
    changeCheck(PLANET_ON);
  });

  expect(await screen.findByRole('button', { name: /Rain song/ })).toBeTruthy();
});

test('a Planet with no projects asks for the first one, and only a search says to try other words', async () => {
  const none = { data: [], meta: { page: 1, totalPages: 1 } };
  fakeServer({ ...LIST, '/allRepos': none, '/search': none });
  await showPlanet();
  expect(await screen.findByRole('heading', { name: 'Nothing shared yet' })).toBeTruthy();

  const box = screen.getByRole('searchbox', { name: 'Search projects and people' });
  fireEvent.change(box, { target: { value: 'rain' } });
  fireEvent.submit(box);

  expect(await screen.findByRole('heading', { name: 'No projects found' })).toBeTruthy();
});

test('Show more asks for the same page again when it did not come', async () => {
  const twoPages = { ...LIST['/allRepos'], meta: { page: 1, totalPages: 3 } };
  fakeServer({ ...LIST, '/allRepos': twoPages });
  await showPlanet();
  await screen.findByRole('button', { name: /Rain song/ });
  const calls = fakeServer({ '/allRepos': { status: 500, json: {} } });
  fireEvent.click(screen.getByRole('button', { name: 'Show more' }));
  await screen.findByText('Something went wrong on the server. Try again.');

  fireEvent.click(screen.getByRole('button', { name: 'Show more' }));

  await vi.waitFor(() => {
    const pages = calls.filter((call) => call.path.startsWith('/allRepos'));
    expect(pages.map((call) => /page=(\d)/.exec(call.path)?.[1])).toEqual(['2', '2']);
  });
  expect(screen.getByRole('button', { name: /Rain song/ })).toBeTruthy();
});

test('with full browser storage, Explore still shows the projects', async () => {
  fakeServer(LIST);
  const { planet } = await showPlanet({ shown: 'nothing' });
  vi.stubGlobal('localStorage', {
    getItem: () => null,
    setItem: () => {
      throw new DOMException('full', 'QuotaExceededError');
    },
    clear: () => undefined,
  });

  act(() => {
    planet.show('explore');
  });

  expect(await screen.findByRole('button', { name: /Rain song/ })).toBeTruthy();
});
