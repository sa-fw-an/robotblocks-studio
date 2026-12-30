import { useEffect, useRef } from 'react';

// What closes each open dialog, the newest last.
const closers: (() => void)[] = [];
// The place in the history the person just left by Back or Forward.
let leftIndex: number | undefined;

function rememberLeft(event: NavigateEvent): void {
  if (event.navigationType !== 'traverse') return;
  // The app goes back by itself too, like when Planet closes, and a dialog must not stop that.
  leftIndex = event.userInitiated ? navigation.currentEntry?.index : undefined;
}

// Runs before the app's own listeners, so what is behind the dialog never hears that the page moved.
function closeNewest(event: PopStateEvent): void {
  const left = leftIndex;
  leftIndex = undefined;
  const close = closers.at(-1);
  if (close === undefined) return;
  // An older browser can't say where the page was, so there the screen behind changes too.
  if ('navigation' in window) {
    if (left === undefined) return;
    event.stopImmediatePropagation();
    history.go(left - (navigation.currentEntry?.index ?? left));
  }
  close();
}

function startListening(): void {
  window.addEventListener('popstate', closeNewest, { capture: true });
  if ('navigation' in window) window.navigation.addEventListener('navigate', rememberLeft);
}

/** While `isOpen`, the browser's Back runs `close` and changes nothing else. With more than one dialog open, only the newest closes. */
export function useCloseOnBack(close: () => void, isOpen = true): void {
  const latest = useRef(close);
  useEffect(() => {
    latest.current = close;
  });
  useEffect(() => {
    if (!isOpen) return;
    const closeLatest = () => {
      latest.current();
    };
    closers.push(closeLatest);
    return () => {
      closers.splice(closers.indexOf(closeLatest), 1);
    };
  }, [isOpen]);
}

// Plugins also start in Node for tests, where there is no window.
if (typeof window !== 'undefined') startListening();
