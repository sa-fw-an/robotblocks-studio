import { useEffect, useState } from 'react';

// A tool view has no way to hear project changes itself, so the plugin's one listener redraws it from here.
const openViews = new Set<() => void>();

/** Draws every open Sampler view again, after a change to the project, undo included. */
export function redrawViews(): void {
  for (const redraw of openViews) redraw();
}

/** Makes the calling view draw again whenever `redrawViews` runs. */
export function useRedrawOnChange(): void {
  const [, setChangeCount] = useState(0);
  useEffect(() => {
    const redraw = (): void => {
      setChangeCount((count) => count + 1);
    };
    openViews.add(redraw);
    return () => {
      openViews.delete(redraw);
    };
  }, []);
}
