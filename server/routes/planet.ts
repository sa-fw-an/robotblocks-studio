import { makeProjectRouter } from '../git-planet/routes/project-routes.ts';
import type { RouterFeature } from '../routes.ts';

/** `planet`: sharing projects as GitHub repos. On only when GIT_PLANET is `on`. */
export const planet: RouterFeature = {
  name: 'planet',
  path: '/api/github',
  makeRouter(environment) {
    return environment.GIT_PLANET === 'on' ? makeProjectRouter() : null;
  },
};
