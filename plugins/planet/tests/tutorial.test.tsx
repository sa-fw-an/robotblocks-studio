// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { findPlanet, openExplore } from '../planet-state';
import { PlanetPiece } from '../tools/planet-piece';
import { ADDRESS, LIST, fakeServer, showPlanet, storedMemory } from './show-planet';
import { startPlanet } from './start-planet';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

async function openPlanetFirstTime() {
  fakeServer(LIST);
  const kernel = await startPlanet({ isOn: true, address: ADDRESS });
  const api = kernel.apiFor('planet');
  render(<PlanetPiece api={api} />);
  act(() => {
    openExplore(api);
  });
  return findPlanet(api);
}

test('the first time Planet opens, How it works shows its steps, and Done closes it for good', async () => {
  await openPlanetFirstTime();
  const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

  expect(screen.getByRole('heading', { name: 'Track my project' })).toBeTruthy();
  press('Next');
  expect(screen.getByRole('heading', { name: 'Save this moment' })).toBeTruthy();
  press('Back');
  expect(screen.getByText('Step 1 of 4')).toBeTruthy();
  for (const step of ['Save this moment', 'Time travel', 'Remix from Planet']) {
    press('Next');
    expect(screen.getByRole('heading', { name: step })).toBeTruthy();
  }
  press('Done');

  expect(screen.queryByRole('dialog', { name: 'How Planet works' })).toBeNull();
  expect(storedMemory()).toMatchObject({ hasSeenTutorial: true });
});

test('once seen, How it works opens only from its button', async () => {
  fakeServer(LIST);
  await showPlanet();
  expect(screen.queryByRole('dialog', { name: 'How Planet works' })).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: 'How it works' }));

  expect(screen.getByRole('dialog', { name: 'How Planet works' })).toBeTruthy();
});
