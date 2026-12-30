import type { PlanetState } from './planet-state';
import { isPageShown } from './shown-screens';
import type { ListScreen } from './shown-screens';

// The Planet page's own address, so Back closes it and a reload opens it again.
const PLANET_HASH = '#planet';
// A playlist's address has its id as well, like `?playlist=<id>#planet`. It is also the link others get: before the
// hash, the app sees it as it starts, and turns Planet on for a visitor who has it off.
const PLAYLIST_NAME = 'playlist';

/** What Planet writes in each history entry it adds: how many of them are in a row up to this one, its list, and
 * whether it is there for a project up close. */
type PlanetEntry = { isPlanetEntry: true; steps: number; list: ListScreen; isProject?: true };

function isAtPlanet(): boolean {
  return location.hash === PLANET_HASH;
}

function readEntry(): PlanetEntry | undefined {
  const state: unknown = history.state;
  // An app from before playlists kept no `steps`.
  if (typeof state !== 'object' || state === null || !('steps' in state)) return undefined;
  // Only this file writes entries with steps, and always whole.
  return state as PlanetEntry;
}

// A link typed by hand may say `?Playlist=`, so the name is read in any case.
function playlistNames(search: URLSearchParams): string[] {
  return [...search.keys()].filter((name) => name.toLowerCase() === PLAYLIST_NAME);
}

function readPlaylistId(): string | undefined {
  const search = new URLSearchParams(location.search);
  const [name = ''] = playlistNames(search);
  const id = (search.get(name) ?? '').trim();
  return id === '' ? undefined : id;
}

// This page's address with another hash, and with this playlist's id or none.
function addressWith(hash: string, playlistId?: string): string {
  const address = new URL(location.href);
  for (const name of playlistNames(address.searchParams)) address.searchParams.delete(name);
  if (playlistId !== undefined) address.searchParams.set(PLAYLIST_NAME, playlistId);
  return address.pathname + address.search + hash;
}

/** The link that opens a playlist in this app, like `https://app.example/?playlist=<id>`. */
export function linkToPlaylist(id: string): string {
  const address = new URL('./', location.href);
  address.searchParams.set(PLAYLIST_NAME, id);
  return address.href;
}

/** Puts Planet in place of the entry Home added as it closed, so Back from Planet goes to Home. */
export function takeHomesEntry(): void {
  const entry: PlanetEntry = { isPlanetEntry: true, steps: 1, list: 'explore' };
  history.replaceState(entry, '', addressWith(PLANET_HASH));
}

// The number of the entry this page is at, when that entry is for a project up close.
function readProjectStep(): number | undefined {
  const entry = isAtPlanet() ? readEntry() : undefined;
  return entry?.isProject === true ? entry.steps : undefined;
}

/** Gives a project up close an entry of its own, so Back closes only the project. Gives back a function for when it
 * closed. */
export function openProjectEntry(close: () => void): () => void {
  const { steps, list } = readEntry() ?? { steps: 0, list: 'explore' };
  const entry: PlanetEntry = { isPlanetEntry: true, steps: steps + 1, list, isProject: true };
  history.pushState(entry, '');
  const follow = () => {
    if (readProjectStep() !== entry.steps) close();
  };
  window.addEventListener('popstate', follow);
  return () => {
    window.removeEventListener('popstate', follow);
    if (readProjectStep() === entry.steps) history.back();
  };
}

/** Leaves the Planet page for the blocks, with an entry of their own after Planet's, so Back returns to Planet. They take
 * the entry of a project up close, which closes. */
export function goToBlocks(planet: PlanetState): void {
  if (isAtPlanet()) {
    // A plain address means the blocks. Adding an entry tells nobody, so this tells the window and Planet, as Back does.
    if (readProjectStep() === undefined) history.pushState(null, '', addressWith(''));
    else history.replaceState(null, '', addressWith(''));
    window.dispatchEvent(new PopStateEvent('popstate'));
  } else if (readPlaylistId() !== undefined) {
    // The app gave the opened project an entry of its own, which kept the playlist's id: a reload would open that.
    history.replaceState(history.state, '', addressWith(location.hash));
  }
  planet.show('nothing');
}

/** Goes from a playlist back to the list it was opened from, or to Explore when it was opened by its link. */
export function leavePlaylist(planet: PlanetState): void {
  if ((readEntry()?.steps ?? 1) > 1) history.back();
  else planet.show('explore');
}

function shownAddress(planet: PlanetState): string | undefined {
  const shown = planet.readShown();
  if (!isPageShown(shown)) return undefined;
  const id = shown === 'playlist' ? planet.readPlaylist() : null;
  return addressWith(PLANET_HASH, id ?? undefined);
}

// Gives the address of what shows now an entry, unless the page is at it already.
function writeAddress(address: string, list: ListScreen): void {
  const steps = isAtPlanet() ? (readEntry()?.steps ?? 1) : 0;
  const isSame = address === location.pathname + location.search + location.hash;
  // What opens from a project up close takes its entry, since the project closes.
  const isThere = isSame || readProjectStep() !== undefined;
  const entry: PlanetEntry = { isPlanetEntry: true, steps: isThere ? steps : steps + 1, list };
  if (isThere) history.replaceState(entry, '', address);
  else history.pushState(entry, '', address);
}

// Follows what Planet shows. Closing goes back past every entry Planet added in a row, to what was open before.
function writeWhatShows(planet: PlanetState): () => void {
  let written = '';
  let list: ListScreen = 'explore';
  return planet.subscribe(() => {
    const shown = planet.readShown();
    const address = shownAddress(planet);
    if (isPageShown(shown) && shown !== 'playlist') list = shown;
    const now = address === undefined ? '' : `${address} ${list}`;
    if (now === written) return;
    written = now;
    if (address !== undefined) writeAddress(address, list);
    else if (isAtPlanet()) history.go(-(readEntry()?.steps ?? 1));
  });
}

// Shows what the address says, after Back, Forward or a reload.
function showWhatIsWritten(planet: PlanetState): void {
  const isOpen = isPageShown(planet.readShown());
  if (!isAtPlanet()) {
    if (isOpen) planet.show('nothing');
    return;
  }
  const id = readPlaylistId();
  const isPlaylist = planet.readShown() === 'playlist';
  if (id === undefined) {
    if (!isOpen || isPlaylist) planet.show(readEntry()?.list ?? 'explore');
  } else if (!isPlaylist || planet.readPlaylist() !== id) {
    planet.showPlaylist(id);
  }
}

// A bookmark or a link opens straight at Planet, so an entry for the blocks goes under it, for closing to go back to.
function openFromBookmark(id: string | undefined): void {
  if (readEntry() !== undefined) return;
  history.replaceState(null, '', addressWith(''));
  const entry: PlanetEntry = { isPlanetEntry: true, steps: 1, list: 'explore' };
  history.pushState(entry, '', addressWith(PLANET_HASH, id));
}

/** Keeps the Planet page and the page's address in step. Gives back a function that stops. */
export function followPlanetAddress(planet: PlanetState): () => void {
  // Plugins also start in Node for tests, where there is no page address.
  if (typeof location === 'undefined') return () => undefined;
  const stopWatching = writeWhatShows(planet);
  const follow = () => {
    showWhatIsWritten(planet);
  };
  window.addEventListener('popstate', follow);
  const id = readPlaylistId();
  if (isAtPlanet() || id !== undefined) {
    openFromBookmark(id);
    follow();
  }
  return () => {
    stopWatching();
    window.removeEventListener('popstate', follow);
  };
}
