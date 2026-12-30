// @vitest-environment happy-dom
import { act, cleanup, screen } from '@testing-library/react';
import type { Project } from '@rbs/plugin-api';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { LIST, ROW, SAVE_BASE64, fakeServer, projectWithId, showPlanet } from './show-planet';

// Brings every picture into view, those drawn now and later.
let comeIntoView: () => void;

beforeEach(() => {
  let isInView = false;
  const watched: (() => void)[] = [];
  comeIntoView = () => {
    isInView = true;
    act(() => {
      for (const tell of watched) tell();
    });
  };
  class Watch {
    constructor(private tell: (entries: { isIntersecting: boolean }[]) => void) {}
    observe = () => {
      const tellNow = () => {
        this.tell([{ isIntersecting: true }]);
      };
      if (isInView) tellNow();
      else watched.push(tellNow);
    };
    disconnect = () => undefined;
  }
  vi.stubGlobal('IntersectionObserver', Watch);
  URL.createObjectURL = vi.fn(() => 'blob:blocks');
  URL.revokeObjectURL = vi.fn();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
  document.documentElement.removeAttribute('style');
});

const SAVED = { ...LIST, '/getProjectData': { content: SAVE_BASE64 } };
const TWO_STACKS: Project = {
  ...projectWithId('p9'),
  blocks: { high: { name: 'logic.start', collapsed: true }, low: { name: 'logic.start' } },
  stacks: [
    { top: 'low', x: 40, y: 300 },
    { top: 'high', x: 500, y: 20 },
  ],
};

async function showCard(project: Project = TWO_STACKS) {
  const blocksPicture = vi.fn((shown: Project) => `<svg>${shown.title}</svg>`);
  await showPlanet({ files: { readFile: () => Promise.resolve({ project }), blocksPicture } });
  const card = await screen.findByRole('button', { name: /Rain song/ });
  return { card, blocksPicture };
}

test("a card with no stage picture shows the project's own top blocks, as an image", async () => {
  fakeServer(SAVED);
  const { card, blocksPicture } = await showCard();

  comeIntoView();

  await vi.waitFor(() => {
    expect(card.querySelector('img')?.getAttribute('src')).toBe('blob:blocks');
  });
  expect(blocksPicture.mock.calls[0]?.[0].stacks).toEqual([{ top: 'high', x: 0, y: 0 }]);
  expect(card.querySelector('.is-blocks svg')).toBeNull();
});

test('a stack saved collapsed is drawn unfolded, so its blocks show', async () => {
  fakeServer(SAVED);
  const { blocksPicture } = await showCard();

  comeIntoView();

  await vi.waitFor(() => {
    expect(blocksPicture.mock.calls[0]?.[0].blocks.high?.collapsed).toBe(false);
  });
});

test('a project is fetched only once its card comes into view', async () => {
  const calls = fakeServer(SAVED);
  await showCard();
  expect(calls.some((call) => call.path.startsWith('/getProjectData'))).toBe(false);

  comeIntoView();

  await vi.waitFor(() => {
    expect(calls.some((call) => call.path.startsWith('/getProjectData'))).toBe(true);
  });
});

test('a stage picture is fetched only once its card comes into view', async () => {
  const row = { ...ROW, hasThumbnail: 1 };
  const calls = fakeServer({ ...SAVED, '/allRepos': { ...LIST['/allRepos'], data: [row] } });
  await showCard();
  expect(calls.some((call) => call.path.startsWith('/thumbnail'))).toBe(false);

  comeIntoView();

  await vi.waitFor(() => {
    expect(calls.some((call) => call.path.startsWith('/thumbnail'))).toBe(true);
  });
});

test('a new theme draws the blocks again in its colours', async () => {
  fakeServer(SAVED);
  const { blocksPicture } = await showCard();
  comeIntoView();
  await vi.waitFor(() => {
    expect(blocksPicture).toHaveBeenCalledTimes(1);
  });

  document.documentElement.style.setProperty('--ui-bg', 'black');

  await vi.waitFor(() => {
    expect(blocksPicture).toHaveBeenCalledTimes(2);
  });
});

test('a project whose save can not be fetched shows its stand-in', async () => {
  fakeServer(LIST);
  const { card, blocksPicture } = await showCard();

  comeIntoView();

  await vi.waitFor(() => {
    expect(card.querySelector('.planet-stand-in')).toBeTruthy();
  });
  expect(blocksPicture).not.toHaveBeenCalled();
});

test('a long list fetches three saves at a time', async () => {
  const rows = [1, 2, 3, 4, 5].map((number) => ({ ...ROW, repoName: `song-${number}` }));
  fakeServer({ '/allRepos': { data: rows, meta: { page: 1, totalPages: 1 } } });
  const answerList = globalThis.fetch;
  const waiting: (() => void)[] = [];
  vi.stubGlobal('fetch', (url: string, options?: RequestInit) => {
    if (!url.includes('/getProjectData')) return answerList(url, options);
    return new Promise((resolve) => {
      waiting.push(() => {
        resolve(Response.json({ content: SAVE_BASE64 }));
      });
    });
  });
  await showPlanet();
  await screen.findAllByRole('button', { name: /Rain song/ });

  comeIntoView();
  await vi.waitFor(() => {
    expect(waiting).toHaveLength(3);
  });
  waiting[0]?.();

  await vi.waitFor(() => {
    expect(waiting).toHaveLength(4);
  });
});
