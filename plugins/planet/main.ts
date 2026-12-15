import { definePlugin } from '@rbs/plugin-api';
import { startPlanetState, toggleMenu } from './planet-state';
import { PlanetPiece } from './tools/planet-piece';
import { PlanetTool } from './tools/planet-tool';
import { watchPlanet } from './watch-planet';

// The tool's window closes as soon as it opens the Planet page, so its size only has to fit a moment.
const MIN_WIDTH = 320;
const MIN_HEIGHT = 200;
// Just before Help (850), so the globe sits with the window's own buttons at the end.
const GLOBE_ORDER = 840;

export default definePlugin({
  tools: [
    {
      name: 'planet',
      title: 'planet.title',
      icon: 'globe',
      view: PlanetTool,
      minWidth: MIN_WIDTH,
      minHeight: MIN_HEIGHT,
    },
  ],
  pieces: [
    {
      name: 'globe',
      space: 'toolbar.end',
      order: GLOBE_ORDER,
      label: 'planet.title',
      icon: 'globe',
      view: PlanetPiece,
      act: toggleMenu,
      watchButton: watchPlanet,
    },
  ],
  start(api) {
    startPlanetState(api);
  },
});
