import { useEffect, useRef } from 'react';
import type { LayoutSize } from './layout-size';
import { shrinkStageEverywhere } from './stage-grow';
import type { StageCardMemory } from './stage-card-place';
import type { UserSettings } from './user-settings';

// The whole page goes full screen, not only the stage, as the run buttons and dialogs sit outside the stage.
function isBrowserFull(): boolean {
  return document.fullscreenElement === document.documentElement;
}

function enterBrowserFull(): void {
  // Missing on some phones; the stage then fills the page under the browser's bars.
  if (!document.fullscreenEnabled || isBrowserFull()) return;
  // The browser refuses without a press, as after a reload; the stage fills the page then too.
  document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => undefined);
}

type FullScreenParts = {
  memory: StageCardMemory;
  remember: (next: StageCardMemory) => void;
  size: LayoutSize;
  userSettings: UserSettings;
  // Puts the stage back in its window.
  leave: () => void;
};

/** Keeps the browser's own full screen in step with the stage's: it goes in and out with the stage, and when the
 * browser leaves by itself, on Escape or a swipe, the stage goes back to its window. */
export function useBrowserFullScreen(parts: FullScreenParts): void {
  const { memory, size, userSettings } = parts;
  const { mode } = memory;
  const partsNow = useRef(parts);
  partsNow.current = parts;
  const before = useRef({ mode, size });

  useEffect(() => {
    const { mode: modeBefore, size: sizeBefore } = before.current;
    before.current = { mode, size };
    // A small window grown to the whole screen may get another layout, which remembers its own stage.
    if (size !== sizeBefore && isBrowserFull()) {
      if (mode !== 'full') partsNow.current.remember({ ...partsNow.current.memory, mode: 'full' });
      return;
    }
    if (mode === 'full' && modeBefore !== 'full') enterBrowserFull();
    if (mode !== 'full' && isBrowserFull()) {
      shrinkStageEverywhere(userSettings);
      void document.exitFullscreen();
    }
  }, [mode, size, userSettings]);

  useEffect(() => {
    const followBrowser = (): void => {
      const isStageFull = partsNow.current.memory.mode === 'full';
      if (!isBrowserFull() && isStageFull) {
        shrinkStageEverywhere(userSettings);
        partsNow.current.leave();
      }
      // The stage went back to its window while the browser was still going full screen.
      if (isBrowserFull() && !isStageFull) void document.exitFullscreen();
    };
    document.addEventListener('fullscreenchange', followBrowser);
    return () => {
      document.removeEventListener('fullscreenchange', followBrowser);
    };
  }, [userSettings]);
}
