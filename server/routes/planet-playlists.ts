import { makePlaylistRouter } from '../git-planet/routes/playlist-routes.ts';
import type { RouterFeature } from '../routes.ts';

// A feature of its own, so an app can tell this server from an older one, whose Planet has no playlists.
/** `planet-playlists`: people's lists of projects on Planet. On whenever Planet is. */
export const planetPlaylists: RouterFeature = {
  name: 'planet-playlists',
  path: '/api/github/playlists',
  makeRouter(environment) {
    return environment.GIT_PLANET === 'on' ? makePlaylistRouter() : null;
  },
};
