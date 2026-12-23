import { readServerLimits } from '../rooms/room-limits.ts';
import { makeRoomRouter } from '../rooms/room-router.ts';
import type { RouterFeature } from '../routes.ts';

/** `rooms`: several people edit one project together. On only when ROOMS is `on`. */
export const rooms: RouterFeature = {
  name: 'rooms',
  path: '/api/rooms',
  makeRouter(environment) {
    return environment.ROOMS === 'on'
      ? makeRoomRouter(readServerLimits(environment), Date.now)
      : null;
  },
};
