/** The screens that have an address of their own. Settings, dialogs and tool windows have none, so Back is never many presses. */
export type AddressScreen = 'home' | 'examples' | 'project';

/** What the page's address asks for: a screen, no screen at all, or a page that belongs to a plugin. */
export type AppAddress =
  { screen: 'home' | 'examples' | 'none' | 'plugin' } | { screen: 'project'; id: string };

// A hash works under any folder the app is served from, and changing it never reloads the page.
const HOME_HASH = '#home';
const EXAMPLES_HASH = '#examples';
const PROJECT_START = '#project/';

// Marks the entry that opening Examples added, so closing Examples can go back to Home.
const EXAMPLES_ENTRY = { isExamplesEntry: true };

// An address typed by hand may hold a broken % code, which names no project.
function readId(encoded: string): string {
  try {
    return decodeURIComponent(encoded);
  } catch {
    return '';
  }
}

/** Reads the page's address, like `#home` or `#project/<id>`. */
export function readAddress(): AppAddress {
  const { hash } = location;
  if (hash === '') return { screen: 'none' };
  if (hash === HOME_HASH) return { screen: 'home' };
  if (hash === EXAMPLES_HASH) return { screen: 'examples' };
  if (!hash.startsWith(PROJECT_START)) return { screen: 'plugin' };
  return { screen: 'project', id: readId(hash.slice(PROJECT_START.length)) };
}

/** The id of the project the page's address names, for storage to open at the start. */
export function readProjectInAddress(): string | undefined {
  const address = readAddress();
  return address.screen === 'project' ? address.id : undefined;
}

function hashOf(screen: AddressScreen, projectId: string): string {
  if (screen === 'home') return HOME_HASH;
  if (screen === 'examples') return EXAMPLES_HASH;
  return PROJECT_START + encodeURIComponent(projectId);
}

/** Adds a history entry for a screen, so Back returns to the one before it. */
export function addAddress(screen: AddressScreen, projectId: string): void {
  const state = screen === 'examples' ? EXAMPLES_ENTRY : null;
  history.pushState(state, '', hashOf(screen, projectId));
}

/** Changes the address of the entry the page is on, without adding one. */
export function replaceAddress(screen: AddressScreen, projectId: string): void {
  history.replaceState(history.state, '', hashOf(screen, projectId));
}

/** True when Home is the entry before Examples, so Back closes Examples. */
export function isHomeBeforeExamples(): boolean {
  const state: unknown = history.state;
  return typeof state === 'object' && state !== null && 'isExamplesEntry' in state;
}
