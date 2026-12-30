// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { ServerCheckService } from '../../server-check/services';
import {
  ROW,
  SAVE_BASE64,
  SIGNED_IN,
  TRACKED,
  fakeServer,
  projectWithId,
  putAllInView,
  showPlanet,
  storeMemory,
} from './show-planet';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

// Every route as `fakeServer` answers it, and the picture of any project from `answer`.
function fakePictures(answer: () => Promise<Response>): void {
  URL.createObjectURL = vi.fn(() => 'blob:picture');
  putAllInView();
  const withPicture = { data: [{ ...ROW, hasThumbnail: 1 }], meta: { page: 1, totalPages: 1 } };
  const mine = { ...ROW, repoName: 'my-tune', projectName: 'My tune', visible: 0, remixedFrom: '' };
  fakeServer({
    '/allRepos': withPicture,
    '/commitHistory': [],
    '/mine': { data: [mine] },
    '/details': { success: true },
    '/publish': { message: 'ok' },
  });
  const fetchOther = globalThis.fetch;
  vi.stubGlobal('fetch', (url: string, options?: RequestInit) =>
    url.includes('/thumbnail/') ? answer() : fetchOther(url, options),
  );
}

const PNG = new Blob(['png'], { type: 'image/png' });

test('a project with a picture shows the one Planet keeps', async () => {
  fakePictures(() => Promise.resolve(new Response(PNG)));
  await showPlanet();

  const picture = await screen.findByRole('img', { name: 'The stage of “Rain song”' });

  expect(picture.getAttribute('src')).toBe('blob:picture');
});

test('a picture that did not come is asked for again when its card shows again', async () => {
  fakePictures(() => Promise.reject(new TypeError('no server')));
  await showPlanet();
  await screen.findByRole('button', { name: /Rain song/ });
  fireEvent.click(screen.getByRole('button', { name: 'My projects' }));

  fakePictures(() => Promise.resolve(new Response(PNG)));
  fireEvent.click(screen.getByRole('button', { name: 'Explore' }));

  expect(await screen.findByRole('img', { name: 'The stage of “Rain song”' })).toBeTruthy();
});

test('sharing a project shows its new picture', async () => {
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
  const answer = vi.fn(() => Promise.resolve(new Response(PNG)));
  fakePictures(answer);
  await showPlanet({ shown: 'mine' });
  await screen.findByRole('img', { name: 'The stage of “My tune”' });
  expect(answer).toHaveBeenCalledTimes(1);

  fireEvent.click(screen.getByRole('button', { name: 'Share on Planet…' }));
  await screen.findByText('Its blocks show in place of a picture.');
  fireEvent.click(screen.getByRole('button', { name: 'Share' }));

  await vi.waitFor(() => {
    expect(answer).toHaveBeenCalledTimes(2);
  });
});

test('a saved moment has the blocks of its project read again', async () => {
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
  const save = { '/getProjectData': { content: SAVE_BASE64 }, '/edit': { message: 'ok' } };
  const calls = fakeServer(save);
  const project = projectWithId('p9');
  const { api, planet, notify } = await showPlanet({
    shown: 'menu',
    files: { readFile: () => Promise.resolve({ project }) },
  });
  const parts = { api, server: api.services.get<ServerCheckService>('server-check') };
  await planet.sharedBlocks.read({ ...parts, token: 't1' }, 'my-tune');

  fireEvent.click(screen.getByRole('menuitem', { name: 'Save this moment…' }));
  fireEvent.change(screen.getByLabelText('What did you change?'), { target: { value: 'Faster' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save moment' }));
  await vi.waitFor(() => {
    expect(notify).toHaveBeenCalled();
  });
  await planet.sharedBlocks.read({ ...parts, token: 't1' }, 'my-tune');

  expect(calls.filter((call) => call.path.startsWith('/getProjectData'))).toHaveLength(2);
});
