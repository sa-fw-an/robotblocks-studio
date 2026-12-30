import { definePlugin } from '@rbs/plugin-api';
import colors from './colors';
import { openLinkedProject } from './open-link';
import { openExplore, openMenu, startPlanetState, stopPlanetState } from './planet-state';
import { PlanetPiece } from './tools/planet-piece';
import { PlanetTool } from './tools/planet-tool';
import { startOnlineSync, stopOnlineSync } from './watch-online';
import { watchPlanet } from './watch-planet';

// The tool's window closes as soon as it opens the Planet page, so its size only has to fit a moment.
const MIN_WIDTH = 320;
const MIN_HEIGHT = 200;
// First in the toolbar's end. It draws no button there, only the menu, page and dialogs it opens over the window.
const VIEW_ORDER = 10;
// After the Home screen's own tiles.
const HOME_ORDER = 600;

export default definePlugin({
  privacy: 'planet.privacy',
  colors,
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
      name: 'planet',
      space: 'toolbar.end',
      order: VIEW_ORDER,
      label: 'planet.title',
      view: PlanetPiece,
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
  projectMenuItems: [
    {
      name: 'open',
      label: 'planet.menuItem',
      help: 'planet.toolLine',
      icon: 'globe',
      act: openMenu,
      watchItem: watchPlanet,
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
