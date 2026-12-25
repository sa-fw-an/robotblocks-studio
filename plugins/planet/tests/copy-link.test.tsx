// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { LIST, SIGNED_IN, TRACKED, fakeServer, showPlanet, storeMemory } from './show-planet';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
});

async function openViewer(): Promise<HTMLElement> {
  fireEvent.click(await screen.findByRole('button', { name: /Rain song/ }));
  return screen.getByRole('dialog', { name: 'Rain song' });
}

const LINK = new URL('./?id=rain-song', location.href).href;

test('Copy link puts the link that opens the project on the clipboard, and says so', async () => {
  const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
  fakeServer(LIST);
  const { announce } = await showPlanet();
  const viewer = await openViewer();

  fireEvent.click(within(viewer).getByRole('button', { name: 'Copy link' }));

  expect(await within(viewer).findByRole('button', { name: 'Link copied' })).toBeTruthy();
  expect(write).toHaveBeenCalledWith(LINK);
  expect(announce).toHaveBeenCalledOnce();
});

test('when the browser refuses the clipboard, the link shows, to copy by hand', async () => {
  vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('not allowed'));
  fakeServer(LIST);
  await showPlanet();
  const viewer = await openViewer();

  fireEvent.click(within(viewer).getByRole('button', { name: 'Copy link' }));

  const box = await within(viewer).findByRole<HTMLInputElement>('textbox', {
    name: 'Copy the link from here',
  });
  expect(box.value).toBe(LINK);
});

test('Show QR code hands on the same link, and is not there without the qr-code plugin', async () => {
  const show = vi.fn();
  fakeServer(LIST);
  await showPlanet({ qrCode: { show } });
  fireEvent.click(within(await openViewer()).getByRole('button', { name: 'Show QR code' }));
  expect(show).toHaveBeenCalledWith({ link: LINK, title: 'Rain song' });

  cleanup();
  await showPlanet();
  const viewer = await openViewer();
  expect(within(viewer).queryByRole('button', { name: 'Show QR code' })).toBeNull();
});

test('a project of mine offers Copy link only while it is shared', async () => {
  fakeServer({ '/commitHistory': [], '/openPR': [] });
  storeMemory({
    account: SIGNED_IN,
    userId: 'u',
    mine: [{ ...TRACKED, isShown: true }],
    liked: [],
    reported: [],
  });
  const { planet } = await showPlanet({ shown: 'mine' });
  expect(await screen.findByRole('button', { name: 'Copy link' })).toBeTruthy();

  planet.remember((memory) => ({ ...memory, mine: [{ ...TRACKED, isShown: false }] }));

  await vi.waitFor(() => {
    expect(screen.queryByRole('button', { name: 'Copy link' })).toBeNull();
  });
});
