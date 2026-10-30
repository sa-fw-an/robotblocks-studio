import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useLayoutSize } from './layout-size';
import { CLOSED_SETTING } from './palette-bar-shown';
import type { BarLayout } from './palette-width';
import type { UserSettings } from './user-settings';

/** How the palette bar is shown: in its side bar, or folded into a header bar in the workspace corner (08 §5). */
type PaletteLook = 'docked' | 'hidden';

// Each change puts focus on the button that changes it back (09 §13.1).
const BUTTON_BACK: Record<PaletteLook, string> = { docked: 'hidePalettes', hidden: 'showPalettes' };

// Focus was in the palettes, or was lost when the part holding it went away.
function hadFocusInPalettes(): boolean {
  const active = document.activeElement;
  if (active === null || active === document.body) return true;
  return document.getElementById('rbs-palette-bar')?.contains(active) ?? false;
}

// Ctrl/Cmd B changes the look without a button press, so this watches the look itself.
function useFocusBack(look: PaletteLook): void {
  const lastLook = useRef(look);
  useEffect(() => {
    if (lastLook.current === look) return;
    lastLook.current = look;
    if (!hadFocusInPalettes()) return;
    document.querySelector<HTMLElement>(`[data-card-button="${BUTTON_BACK[look]}"]`)?.focus();
  }, [look]);
}

/** How the palette bar is shown for this layout, kept per user (09 §12). A phone shows it as a drawer instead. */
export function usePaletteModes(userSettings: UserSettings) {
  const values = useSyncExternalStore(userSettings.subscribe, userSettings.read);
  const layout = useLayoutSize();
  const isPhone = layout === 'phone';
  const barLayout: BarLayout = layout === 'tablet' ? 'tablet' : 'desktop';
  const look: PaletteLook = !isPhone && values[CLOSED_SETTING] === true ? 'hidden' : 'docked';
  useFocusBack(look);
  return { look, isPhone, barLayout };
}
