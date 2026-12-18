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
  ],
  start(api) {
    const tour = startTourState(api);
    // Only the first visit opens the welcome tour by itself. After that, the toolbar button opens it.
    api.messages.on('app.welcomed', () => {
      tour.openSlides();
    });
  },
});
