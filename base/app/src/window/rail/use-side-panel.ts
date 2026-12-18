import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useLayoutSize } from '../layout-size';
import { CLOSED_SETTING } from '../palette-bar-shown';
import type { BarLayout } from '../palette-width';
import { readSidePanelView, VIEW_SETTING } from './side-panel-view';
import type { SidePanelView } from './side-panel-view';
import type { UserSettings } from '../user-settings';

// Focus was in the side panel, or was lost when the button holding it went away.
function hadFocusInPanel(): boolean {
  const active = document.activeElement;
  if (active === null || active === document.body) return true;
  return document.getElementById('rbs-palette-bar')?.contains(active) ?? false;
}

// Hidden, focus goes to the rail's button that shows the panel again; shown again, to the panel's hide button.
// Ctrl/Cmd B hides and shows without a button press, so this watches the panel itself.
function useFocusBack(isOpen: boolean): void {
  const wasOpen = useRef(isOpen);
  useEffect(() => {
    if (wasOpen.current === isOpen) return;
    wasOpen.current = isOpen;
    if (!hadFocusInPanel()) return;
    const button = isOpen ? '[data-card-button="hidePanel"]' : '[data-rail-button="showPanel"]';
    document.querySelector<HTMLElement>(button)?.focus();
  }, [isOpen]);
}

/** Whether the side panel shows and which view it shows, kept per user, and ways to change them. A phone shows
    only the blocks, as a drawer, so its panel never hides or changes view. */
export function useSidePanel(userSettings: UserSettings) {
  const values = useSyncExternalStore(userSettings.subscribe, userSettings.read);
  const layout = useLayoutSize();
  const isPhone = layout === 'phone';
  const barLayout: BarLayout = layout === 'tablet' ? 'tablet' : 'desktop';
  const isOpen = isPhone || values[CLOSED_SETTING] !== true;
  const view: SidePanelView = isPhone ? 'blocks' : readSidePanelView(values[VIEW_SETTING]);
  useFocusBack(isOpen);

  function show(next: SidePanelView): void {
    void userSettings.change(VIEW_SETTING, next);
    void userSettings.change(CLOSED_SETTING, false);
  }
  function hide(): void {
    void userSettings.change(CLOSED_SETTING, true);
  }
  // A second press on the rail's button for the view already shown hides the panel.
  function toggle(next: SidePanelView): void {
    if (isOpen && view === next) hide();
    else show(next);
  }
  return { isPhone, barLayout, isOpen, view, show, hide, toggle };
}
