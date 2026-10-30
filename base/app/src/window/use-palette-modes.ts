import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { CardPlace } from './card-place';
import { useLayoutSize } from './layout-size';
import { CLOSED_SETTING } from './palette-bar-shown';
import {
  firstPlace,
  paletteCardSetting,
  readPaletteCardMemory,
  storedPaletteCard,
} from './palette-card-place';
import type { PaletteCardMemory } from './palette-card-place';
import { paletteWidth, WIDTH_SETTINGS } from './palette-width';
import type { BarLayout } from './palette-width';
import type { UserSettings } from './user-settings';

/** How the palette bar is shown: in its side bar, floating as a card over the workspace, or folded into a header
    bar in the workspace corner (08 §5). */
type PaletteLook = 'docked' | 'floating' | 'hidden';

// Each change puts focus on the button that changes it back (09 §13.1).
const BUTTON_BACK: Record<PaletteLook, string> = {
  docked: 'popOut',
  floating: 'dockPalettes',
  hidden: 'showPalettes',
};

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
    // Coming back from hidden, focus goes to the hide button, whichever way the bar is shown.
    const button = lastLook.current === 'hidden' ? 'hidePalettes' : BUTTON_BACK[look];
    lastLook.current = look;
    if (!hadFocusInPalettes()) return;
    document.querySelector<HTMLElement>(`[data-card-button="${button}"]`)?.focus();
  }, [look]);
}

// The first time the bar floats, it starts as wide as its side bar, in the workspace's top corner.
function startingPlace(barWidth: number): CardPlace {
  const workspace = document.getElementById('rbs-workspace');
  const area = { width: workspace?.clientWidth ?? 0, height: workspace?.clientHeight ?? 0 };
  return firstPlace(barWidth, area);
}

/** How the palette bar is shown for this layout, kept per user (09 §12), and ways to change it. A phone shows it
    as a drawer instead, so it never floats or folds there. */
export function usePaletteModes(userSettings: UserSettings) {
  const values = useSyncExternalStore(userSettings.subscribe, userSettings.read);
  const layout = useLayoutSize();
  const isPhone = layout === 'phone';
  const barLayout: BarLayout = layout === 'tablet' ? 'tablet' : 'desktop';
  const setting = paletteCardSetting(barLayout);
  const memory = readPaletteCardMemory(values[setting]);
  let look: PaletteLook = memory.isFloating ? 'floating' : 'docked';
  if (isPhone) look = 'docked';
  else if (values[CLOSED_SETTING] === true) look = 'hidden';
  useFocusBack(look);

  function remember(next: PaletteCardMemory): void {
    void userSettings.change(setting, storedPaletteCard(next));
  }
  function setFloating(isFloating: boolean): void {
    const barWidth = paletteWidth(values[WIDTH_SETTINGS[barLayout]], barLayout);
    remember({ isFloating, place: memory.place ?? startingPlace(barWidth) });
  }
  return { look, isPhone, barLayout, memory, remember, setFloating };
}
