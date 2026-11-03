// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { showWindow } from './window-setup';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

// The event Chrome and Edge send when they could install the app, with the browser's own install question.
function offerToInstall() {
  const prompt = vi.fn(() => Promise.resolve());
  const offer = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt });
  act(() => {
    window.dispatchEvent(offer);
  });
  return { offer, prompt };
}

function openSettings(): void {
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
}

test('Install app is not in Settings until the browser offers to install', async () => {
  await showWindow();
  openSettings();
  expect(screen.queryByRole('button', { name: 'Install app' })).toBeNull();

  offerToInstall();

  expect(screen.getByRole('button', { name: 'Install app' })).toBeTruthy();
});

test("the offer is kept from the browser's own install bar, and Install app asks the browser's question", async () => {
  await showWindow();
  const { offer, prompt } = offerToInstall();
  openSettings();

  fireEvent.click(screen.getByRole('button', { name: 'Install app' }));

  expect(offer.defaultPrevented).toBe(true);
  expect(prompt).toHaveBeenCalledOnce();
  await waitFor(() => {
    expect(screen.queryByRole('button', { name: 'Install app' })).toBeNull();
  });
});

test('Install app goes away once the app is installed', async () => {
  await showWindow();
  offerToInstall();
  openSettings();

  act(() => {
    window.dispatchEvent(new Event('appinstalled'));
  });

  expect(screen.queryByRole('button', { name: 'Install app' })).toBeNull();
});

test('an app already running installed never shows Install app', async () => {
  vi.spyOn(window, 'matchMedia').mockReturnValue(window.matchMedia('all'));
  await showWindow();

  offerToInstall();
  openSettings();

  expect(screen.queryByRole('button', { name: 'Install app' })).toBeNull();
});
