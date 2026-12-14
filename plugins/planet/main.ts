import { definePlugin } from '@rbs/plugin-api';
import { PlanetView } from './tools/planet-view';

// A window opens at its smallest size, so this fits the search and two cards side by side.
const MIN_WIDTH = 440;
const MIN_HEIGHT = 420;

export default definePlugin({
  tools: [
    {
      name: 'planet',
      title: 'planet.title',
      icon: 'globe',
      view: PlanetView,
      minWidth: MIN_WIDTH,
      minHeight: MIN_HEIGHT,
    },
  ],
});
