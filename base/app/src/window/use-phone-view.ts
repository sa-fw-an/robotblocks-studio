import { useEffect, useState } from 'react';
import type { PhoneView } from './PhoneBar';

/** Which main area a phone shows, and whether the palette drawer is open over it. */
export function usePhoneView(isDragging: boolean) {
  const [view, setView] = useState<PhoneView>('blocks');
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);

  // The drawer slides away as soon as a drag starts, so the blocks can drop anywhere.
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

  // For the workspace menu's search, whose box is in the drawer, and for a plugin that shows a palette.
  function openPalettes(): void {
    setView('blocks');
    setIsPaletteOpen(true);
  }

  // Blocks a tap added land in the Blocks view, so the drawer slides away to show them.
  function closePalettes(): void {
    setIsPaletteOpen(false);
  }

  return { view, isPaletteOpen, choose, togglePalettes, openPalettes, closePalettes };
}
