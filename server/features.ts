import type { Feature } from './routes.ts';
import { planet } from './routes/planet.ts';

/** Every feature the server has. A new feature is one file in `routes/`, added to this list. */
export const FEATURES: readonly Feature[] = [planet];
