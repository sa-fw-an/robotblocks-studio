import type { UserSettings } from './user-settings';

/** Whether the side panel is hidden is kept per user, not in the project. */
export const CLOSED_SETTING = 'app.paletteBarClosed';

/** Hides the side panel, or shows it again, with Ctrl/Cmd B. */
export function togglePaletteBar(userSettings: Pick<UserSettings, 'read' | 'change'>): void {
  void userSettings.change(CLOSED_SETTING, userSettings.read()[CLOSED_SETTING] !== true);
}
