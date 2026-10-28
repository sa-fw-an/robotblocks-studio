import type { PluginApi, SettingDefinition } from '@rbs/plugin-api';
import type { TourState } from './tour-state';

/** When on, the welcome tour opens at the start of each visit. The welcome turns it on; finishing or "Don't show again" turns it off. */
export const openAtStartSetting: Extract<SettingDefinition, { type: 'yes-no' }> = {
  name: 'openAtStart',
  label: 'tour.settings.openAtStart.label',
  scope: 'user',
  type: 'yes-no',
  default: false,
};

// Turning a plugin on or off starts the tour plugin again, but the tour opens by itself once per page only.
let isStartChecked = false;

/** Opens the slides if the user has not finished them yet, the first time the tour's piece shows on this page. */
export function openAtStartOnce(api: PluginApi, tour: TourState): void {
  if (isStartChecked) return;
  isStartChecked = true;
  if (api.settings.read(openAtStartSetting)) tour.openSlides();
}

/** The first visit: the welcome is answered, so the slides open now and at each start until they are finished. */
export function openAfterWelcome(api: PluginApi, tour: TourState): void {
  isStartChecked = true;
  api.settings.change(openAtStartSetting, true);
  tour.openSlides();
}
