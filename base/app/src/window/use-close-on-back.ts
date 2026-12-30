import { useEffect } from 'react';

/** Closes a dialog when the browser's Back or Forward leaves the screen it was opened on, so it isn't waiting there later. */
export function useCloseOnBack(close: () => void): void {
  useEffect(() => {
    window.addEventListener('popstate', close);
    return () => {
      window.removeEventListener('popstate', close);
    };
  }, [close]);
}
