import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';

/** The words filling the screen: the dialog they are in, and the part of it the browser makes full screen. */
export type FullView = {
  dialogRef: RefObject<HTMLDialogElement | null>;
  screenRef: RefObject<HTMLDivElement | null>;
  // The browser said no, or can't, so the words fill the page instead.
  isRefused: boolean;
};

/** Opens the full view as it is drawn, asks the browser for the whole screen, and calls `leave` when the browser gives it back. */
export function useFullView(leave: () => void): FullView {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const [isRefused, setIsRefused] = useState(false);
  useEffect(() => {
    const dialog = dialogRef.current;
    const screen = screenRef.current;
    if (dialog === null || screen === null) return;
    dialog.showModal();
    const refuse = () => {
      setIsRefused(true);
    };
    // Missing on some phones.
    if (document.fullscreenEnabled) {
      screen.requestFullscreen({ navigationUI: 'hide' }).catch(refuse);
    } else {
      refuse();
    }
    const followBrowser = () => {
      if (document.fullscreenElement === null) leave();
      else setIsRefused(false);
    };
    document.addEventListener('fullscreenchange', followBrowser);
    return () => {
      document.removeEventListener('fullscreenchange', followBrowser);
      if (document.fullscreenElement === screen) void document.exitFullscreen();
      dialog.close();
    };
  }, [leave]);
  return { dialogRef, screenRef, isRefused };
}
