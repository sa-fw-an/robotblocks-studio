import { useEffect, useState } from 'react';
import type { PhoneView } from './PhoneBar';

/** Which main area a phone shows, and whether the palette drawer is open over it (09 §4, 08 §13.2). */
export function usePhoneView(isDragging: boolean) {
  const [view, setView] = useState<PhoneView>('blocks');
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);

  // The drawer slides away as soon as a drag starts, so the blocks can drop anywhere (08 §13.2).
  useEffect(() => {
    if (isDragging) setIsPaletteOpen(false);
  }, [isDragging]);

  function choose(next: PhoneView): void {
    setView(next);
    setIsPaletteOpen(false);
  }

  // Blocks from the drawer drop into the workspace, so opening it shows the Blocks view.
  function togglePalettes(): void {
    setView('blocks');
    setIsPaletteOpen(!isPaletteOpen);
  }

  return { view, isPaletteOpen, choose, togglePalettes };
}
