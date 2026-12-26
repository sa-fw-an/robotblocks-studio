import type { Feature, RouterFeature } from './routes.ts';
import { planet } from './routes/planet.ts';
import { planetPlaylists } from './routes/planet-playlists.ts';
import { rooms } from './routes/rooms.ts';
import { ai } from './routes/ai.ts';

/** Every feature the server has. A new feature is one file in `routes/`, added to this list. */
export const FEATURES: readonly (Feature | RouterFeature)[] = [ai, planetPlaylists, planet, rooms];
