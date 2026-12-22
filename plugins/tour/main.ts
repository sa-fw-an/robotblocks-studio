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
    // Only the first visit opens the welcome tour by itself. After that, Help's item opens it.
    api.messages.on('app.welcomed', () => {
      tour.openSlides();
    });
  },
});
