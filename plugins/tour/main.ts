import { definePlugin } from '@rbs/plugin-api';
import { TourButton } from './tour-button';
import { startTourState } from './tour-state';

// Just before the base's Settings button (900), so the two sit together at the end of the toolbar (09 §3.2).
const TOUR_BUTTON_ORDER = 890;

export default definePlugin({
  pieces: [
    {
      name: 'start',
      space: 'toolbar.end',
      order: TOUR_BUTTON_ORDER,
      label: 'tour.start',
      view: TourButton,
    },
  ],
  start(api) {
    const tour = startTourState(api);
    // The first visit: the tour starts once the user has answered the welcome (09 §11.4).
    api.messages.on('app.welcomed', () => {
      tour.start();
    });
  },
});
