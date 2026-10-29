import type { UserSettings } from './user-settings';

/** Whether the palette bar is hidden is kept per user, not in the project (09 §12). */
export const CLOSED_SETTING = 'app.paletteBarClosed';

/** Hides the palette bar, or shows it again: from its button, or with Ctrl/Cmd B. */
export function togglePaletteBar(userSettings: Pick<UserSettings, 'read' | 'change'>): void {
  void userSettings.change(CLOSED_SETTING, userSettings.read()[CLOSED_SETTING] !== true);
}
