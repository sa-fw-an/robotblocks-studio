import { definePlugin } from '@rbs/plugin-api';
import { TourView } from './tour-view';
import { openTour, startTourState } from './tour-state';

export default definePlugin({
  pieces: [
    {
      name: 'start',
      space: 'help.menu',
      order: 0,
      label: 'tour.start',
      icon: 'compass',
      view: TourView,
      act: openTour,
    },
  ],
  start(api) {
    const tour = startTourState(api);
    // Only the first visit gets the short welcome tour. After that, Help's item opens all the slides.
    api.messages.on('app.welcomed', () => {
      tour.openWelcome();
    });
  },
});
