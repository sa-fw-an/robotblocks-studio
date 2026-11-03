import { definePlugin } from '@rbs/plugin-api';
import { openAfterWelcome, openAtStartSetting } from './open-at-start';
import { TourButton } from './tour-button';
import { findTour, startTourState } from './tour-state';

// Just before the base's Settings button (900), so the two sit together at the end of the toolbar (09 §3.2).
const TOUR_BUTTON_ORDER = 890;

export default definePlugin({
  pieces: [
    {
      name: 'start',
      space: 'toolbar.end',
      order: TOUR_BUTTON_ORDER,
      label: 'tour.start',
      icon: 'compass',
      view: TourButton,
    },
  ],
  settings: [openAtStartSetting],
  // Settings › Project opens the welcome tour again too (09 §11.3).
  settingsActions: [
    {
      name: 'start',
      label: 'tour.start',
      icon: 'compass',
      act: (api) => {
        findTour(api).openSlides();
      },
    },
  ],
  start(api) {
    const tour = startTourState(api);
    // The first visit: the welcome tour opens once the user has answered the welcome (09 §11.4).
    api.messages.on('app.welcomed', () => {
      openAfterWelcome(api, tour);
    });
  },
});
