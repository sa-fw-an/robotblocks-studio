// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import * as thumbnails from '../thumbnail';
import {
  ROW,
  SAVE_BASE64,
  SIGNED_IN,
  TRACKED,
  fakeServer,
  projectWithId,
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

const ANSWERS = {
  '/mine': {
    data: [
      { ...ROW, repoName: 'waltz', projectName: 'Waltz', visible: 0, remixedFrom: '' },
      { ...ROW, repoName: 'my-tune', projectName: 'My tune', visible: 0, remixedFrom: '' },
    ],
  },
  '/tagManifest': { success: true, data: {} },
  '/commitHistory': [],
  '/openPR': [],
  '/getProjectData': { success: true, content: SAVE_BASE64 },
};

test('sharing a project that is not open shows the picture of that project', async () => {
  const other = { ...TRACKED, repoName: 'waltz', title: 'Waltz', project: 'p9' };
  storeMemory({ account: SIGNED_IN, mine: [other] });
  fakeServer(ANSWERS);
  const make = vi.spyOn(thumbnails, 'makeThumbnail').mockResolvedValue(null);
  const waltz = projectWithId('waltz-save');
  await showPlanet({
    shown: 'mine',
    files: { readFile: () => Promise.resolve({ project: waltz }) },
  });

  fireEvent.click(within(travelPanel()).getByRole('button', { name: 'Share on Planet…' }));
  await screen.findByText('Its blocks show in place of a picture.');

  expect(make.mock.calls.map(([, project]) => project.id)).toEqual(['waltz-save']);
});

test('Share says when others do not get the newest changes', async () => {
  storeMemory({ account: SIGNED_IN, mine: [TRACKED] });
  fakeServer(ANSWERS);
  await showPlanet({ shown: 'mine' });

  fireEvent.click(within(travelPanel()).getByRole('button', { name: 'Share on Planet…' }));

  const words = 'Others get your newest saved moment, without the changes you made after it.';
  expect(await screen.findByText(words)).toBeTruthy();
});
