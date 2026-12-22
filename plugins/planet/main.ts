import { definePlugin } from '@rbs/plugin-api';
import { openLinkedProject } from './open-link';
import { openExplore, startPlanetState, stopPlanetState, toggleMenu } from './planet-state';
import { PlanetPiece } from './tools/planet-piece';
import { PlanetTool } from './tools/planet-tool';
import { startOnlineSync, stopOnlineSync } from './watch-online';
import { watchPlanet } from './watch-planet';

// The tool's window closes as soon as it opens the Planet page, so its size only has to fit a moment.
const MIN_WIDTH = 320;
const MIN_HEIGHT = 200;
// Just before Help (850), so the globe sits with the window's own buttons at the end.
const GLOBE_ORDER = 840;
// After the Home screen's own tiles.
const HOME_ORDER = 600;

export default definePlugin({
  tools: [
    {
      name: 'planet',
      title: 'planet.title',
      description: 'planet.toolLine',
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
    {
      name: 'home',
      space: 'home',
      order: HOME_ORDER,
      label: 'planet.home.title',
      about: 'planet.toolLine',
      icon: 'globe',
      act: openExplore,
    },
  ],
  start(api) {
    startPlanetState(api);
    startOnlineSync(api);
    void openLinkedProject(api);
  },
  stop(api) {
    stopOnlineSync(api);
    stopPlanetState(api);
  },
});
