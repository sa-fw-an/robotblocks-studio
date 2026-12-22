import { definePlugin } from '@rbs/plugin-api';
import { TourView } from './tour-view';
import { openTour, startTourState } from './tour-state';

// Just before the base's Settings button (900), so the two sit together at the end of the toolbar.
const TOUR_BUTTON_ORDER = 890;

export default definePlugin({
  pieces: [
    {
      name: 'start',
      space: 'toolbar.end',
      order: TOUR_BUTTON_ORDER,
      label: 'tour.start',
      icon: 'compass',
      view: TourView,
      act: openTour,
    },
    {
      name: 'help',
      space: 'help',
      order: 100,
      label: 'tour.start',
      icon: 'compass',
      act: openTour,
    },
  ],
  start(api) {
    const tour = startTourState(api);
    // Only the first visit gets the short welcome tour. After that, the toolbar button and Help open all the slides.
    api.messages.on('app.welcomed', () => {
      tour.openWelcome();
    });
  },
});
