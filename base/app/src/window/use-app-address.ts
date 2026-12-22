import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import type { ProjectSource } from '../project-source';
import { addAddress, isHomeBeforeExamples, readAddress, replaceAddress } from './app-address';
import type { AddressScreen, AppAddress } from './app-address';

type AddressParts = {
  project: Pick<ProjectSource, 'read' | 'subscribe'>;
  // False on a first visit, until the intro and the picker are done.
  isHomeAtStart: boolean;
  // True when the address named something to open as the page loaded.
  isLinkVisit: boolean;
  /** Opens a stored project. Gives false when it is not stored here, or can't be read. */
  openStored: (id: string) => Promise<boolean>;
  /** Says that the project a bookmark or a link names is not in this browser. */
  tellMissing: () => void;
  /** Runs as Home or Examples covers the blocks. */
  onCovered: () => void;
  /** Runs as Home or Examples leaves the blocks in view. */
  onUncovered: () => void;
};

type Latest = RefObject<AddressParts>;
type Show = (screen: AddressScreen) => void;

function isOpen(parts: AddressParts, address: AppAddress): boolean {
  return address.screen === 'project' && address.id === parts.project.read().id;
}

// The screen for an address, once the project it names is open. A plugin's page draws itself over the blocks.
function screenOf(address: AppAddress): AddressScreen {
  return address.screen === 'home' || address.screen === 'examples' ? address.screen : 'project';
}

// A plain address opens at Home, and so does one naming a project that is not here. What a link opens or says shows
// at the blocks, so Home must not cover them.
function firstScreen(parts: AddressParts): AddressScreen {
  if (!parts.isHomeAtStart || parts.isLinkVisit) return 'project';
  const address = readAddress();
  if (address.screen === 'none') return 'home';
  if (address.screen === 'project' && !isOpen(parts, address)) return 'home';
  return screenOf(address);
}

// The screen that shows, and the one way to change it. The ref is for listeners, which are added once.
function useScreen(latest: Latest) {
  const [screen, setScreen] = useState(() => firstScreen(latest.current));
  const shown = useRef(screen);
  const show = useCallback(
    (next: AddressScreen) => {
      const wasCovered = shown.current !== 'project';
      shown.current = next;
      setScreen(next);
      if (wasCovered && next === 'project') latest.current.onUncovered();
      if (!wasCovered && next !== 'project') latest.current.onCovered();
    },
    [latest],
  );
  return { screen, shown, show };
}

// Back and Forward may be pressed again while a project is still opening, so the address is read again after each.
async function openUntilItMatches(latest: Latest): Promise<void> {
  let address = readAddress();
  while (address.screen === 'project' && !isOpen(latest.current, address)) {
    const wanted = address.id;
    const isNowOpen = await latest.current.openStored(wanted);
    address = readAddress();
    if (!isNowOpen && address.screen === 'project' && address.id === wanted) {
      replaceAddress('home', wanted);
      address = readAddress();
    }
  }
}

// Follows Back and Forward, and gives a project opened from the blocks an entry of its own.
function followAddress(latest: Latest, show: Show): () => void {
  let isOpening = false;
  async function openProject(): Promise<void> {
    if (isOpening) return;
    isOpening = true;
    try {
      await openUntilItMatches(latest);
    } finally {
      isOpening = false;
    }
    show(screenOf(readAddress()));
  }
  function follow(): void {
    const address = readAddress();
    if (address.screen === 'none') replaceAddress('project', latest.current.project.read().id);
    if (address.screen === 'project' && !isOpen(latest.current, address)) void openProject();
    else show(screenOf(address));
  }
  const stopListening = latest.current.project.subscribe((update) => {
    if (update.kind !== 'opened' || isOpening) return;
    const address = readAddress();
    // Home and Examples add the entry themselves as they close.
    if (screenOf(address) !== 'project' || isOpen(latest.current, address)) return;
    addAddress('project', latest.current.project.read().id);
  });
  window.addEventListener('popstate', follow);
  return () => {
    stopListening();
    window.removeEventListener('popstate', follow);
  };
}

// At the start the address is made to say what shows, without adding an entry.
function settleFirstAddress(parts: AddressParts, screen: AddressScreen): void {
  const address = readAddress();
  if (address.screen === 'plugin') return;
  const isMissing = address.screen === 'project' && !isOpen(parts, address);
  if (isMissing && parts.isHomeAtStart) parts.tellMissing();
  replaceAddress(screen, parts.project.read().id);
}

/** Which screen shows, kept in step with the page's address, so Back, Forward, reload and bookmarks work as on any site. */
export function useAppAddress(parts: AddressParts) {
  const latest = useRef(parts);
  useEffect(() => {
    latest.current = parts;
  });
  const { screen, shown, show } = useScreen(latest);
  useEffect(() => {
    settleFirstAddress(latest.current, shown.current);
    return followAddress(latest, show);
  }, [shown, show]);
  const { isHomeAtStart } = parts;
  const isFirstVisit = useRef(!isHomeAtStart);
  useEffect(() => {
    if (!isHomeAtStart || !isFirstVisit.current) return;
    isFirstVisit.current = false;
    // The picker is answered: Home goes under the first project, so Back finds it there too.
    replaceAddress('home', '');
    addAddress('project', latest.current.project.read().id);
  }, [isHomeAtStart]);
  const go = (next: AddressScreen) => {
    addAddress(next, latest.current.project.read().id);
    show(next);
  };
  return {
    screen,
    go,
    closeExamples: () => {
      closeExamples(show);
    },
  };
}

// Closing Examples goes back to the Home it opened from. A bookmark of Examples has no Home before it.
function closeExamples(show: Show): void {
  if (isHomeBeforeExamples()) {
    history.back();
    return;
  }
  replaceAddress('home', '');
  show('home');
}
