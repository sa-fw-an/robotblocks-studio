import type { PlanetState } from './planet-state';

// The Planet page's own address, so Back closes it and a reload opens it again.
const PLANET_HASH = '#planet';
// Marks the entries Planet added: there is always a page of the app before one.
const PLANET_ENTRY = { isPlanetEntry: true };

function isAtPlanet(): boolean {
  return location.hash === PLANET_HASH;
}

function isPlanetEntry(state: unknown): boolean {
  return typeof state === 'object' && state !== null && 'isPlanetEntry' in state;
}

function isPageOpen(planet: PlanetState): boolean {
  return planet.readShown() === 'explore' || planet.readShown() === 'mine';
}

/** Puts Planet in place of the entry Home added as it closed, so Back from Planet goes to Home. */
export function takeHomesEntry(): void {
  history.replaceState(PLANET_ENTRY, '', PLANET_HASH);
}

// A bookmark opens straight at Planet, so an entry for the blocks goes under it, for closing to go back to.
function openFromBookmark(): void {
  if (isPlanetEntry(history.state)) return;
  history.replaceState(null, '', location.pathname + location.search);
  history.pushState(PLANET_ENTRY, '', PLANET_HASH);
}

/** Keeps the Planet page and the page's address in step. Gives back a function that stops. */
export function followPlanetAddress(planet: PlanetState): () => void {
  // Plugins also start in Node for tests, where there is no page address.
  if (typeof location === 'undefined') return () => undefined;
  let wasOpen = false;
  const stopWatching = planet.subscribe(() => {
    const isOpen = isPageOpen(planet);
    if (isOpen === wasOpen) return;
    wasOpen = isOpen;
    if (isOpen && !isAtPlanet()) history.pushState(PLANET_ENTRY, '', PLANET_HASH);
    if (!isOpen && isAtPlanet()) history.back();
  });
  function follow(): void {
    if (isAtPlanet() !== isPageOpen(planet)) planet.show(isAtPlanet() ? 'explore' : 'nothing');
  }
  window.addEventListener('popstate', follow);
  if (isAtPlanet()) {
    openFromBookmark();
    planet.show('explore');
  }
  return () => {
    stopWatching();
    window.removeEventListener('popstate', follow);
  };
}
