import { useCallback, useEffect, useRef, useState } from 'react';

// Home's own address. A hash works under any folder the app is served from, and the page never reloads.
const HOME_HASH = '#home';

// Marks the history entry that opening Home added, so closing Home can go back to the entry before it.
const HOME_ENTRY = { isHomeEntry: true };

function isAtHomeAddress(): boolean {
  return location.hash === HOME_HASH;
}

function isHomeEntry(state: unknown): boolean {
  return typeof state === 'object' && state !== null && 'isHomeEntry' in state;
}

// The address with Home's hash taken off. Other plugins' history state, like a shared link's, is kept.
function leaveHomeAddress(): void {
  history.replaceState(history.state, '', location.pathname + location.search);
}

/** Whether Home shows, kept in step with the address: Home is `#home`, so Back, Forward and reload work as on any page.
    `tellClosed` runs each time Home closes, however it closed. */
export function useHomeAddress(isHomeAtStart: boolean, tellClosed: () => void) {
  // Only the first answer counts: on a first visit it changes once the picker is answered, with the blocks in view.
  const isOpenAtStart = useRef(isHomeAtStart).current;
  const [isOpen, setIsOpen] = useState(isOpenAtStart);
  // Read by the Back and Forward listener, which is added once.
  const isOpenNow = useRef(isOpenAtStart);
  const latestTellClosed = useRef(tellClosed);
  useEffect(() => {
    latestTellClosed.current = tellClosed;
  });
  const show = useCallback((isShown: boolean) => {
    if (isOpenNow.current === isShown) return;
    isOpenNow.current = isShown;
    setIsOpen(isShown);
    if (!isShown) latestTellClosed.current();
  }, []);
  useEffect(() => {
    // At the start the address says what shows, without adding a history entry.
    if (isOpenAtStart && !isAtHomeAddress()) history.replaceState(history.state, '', HOME_HASH);
    if (!isOpenAtStart && isAtHomeAddress()) leaveHomeAddress();
    function followAddress(): void {
      show(isAtHomeAddress());
    }
    window.addEventListener('popstate', followAddress);
    return () => {
      window.removeEventListener('popstate', followAddress);
    };
  }, [isOpenAtStart, show]);
  return {
    isOpen,
    open: () => {
      if (isOpenNow.current) return;
      history.pushState(HOME_ENTRY, '', HOME_HASH);
      show(true);
    },
    // Closing goes back over the entry opening added, so Home doesn't pile up in the history.
    close: () => {
      show(false);
      if (isHomeEntry(history.state)) history.back();
      else leaveHomeAddress();
    },
  };
}
