import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach } from 'vitest';
import type { JsonValue, Reply } from '../json.ts';
import type { Routes } from '../routes.ts';
import { planet } from '../routes/planet.ts';

/** A tiny "save file": only the two bytes every zip file starts with, which is what the server checks. */
export const SAVE_FILE = Buffer.from([0x50, 0x4b, 3, 4, 0]).toString('base64');

/** A tiny "picture": only the eight bytes every PNG starts with, which is what the server checks. */
const PNG_THUMBNAIL = `data:image/png;base64,${Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0]).toString('base64')}`;

/** A good body for publish and update. */
export const ENTRY = {
  title: 'My song',
  description: 'A short tune',
  tags: ['Drums', 'loop'],
  file: SAVE_FILE,
  thumbnail: PNG_THUMBNAIL,
};

const dataDirs: string[] = [];

afterEach(() => {
  for (const dataDir of dataDirs.splice(0)) rmSync(dataDir, { recursive: true, force: true });
});

/** Planet's routes, with an empty database in a new temporary folder. */
export function startPlanet(extra: Record<string, string> = {}): Routes {
  const dataDir = mkdtempSync(join(tmpdir(), 'planet-'));
  dataDirs.push(dataDir);
  const routes = planet.makeRoutes({ PLANET: 'on', DATA_DIR: dataDir, ...extra });
  if (routes === null) throw new Error('Planet did not switch on');
  return routes;
}

/** Calls one route, like `call(routes, 'GET /planet/project?id=1')`, from the IP address given. */
export function call(
  routes: Routes,
  route: string,
  body?: JsonValue,
  callerAddress = '127.0.0.1',
): Promise<Reply> {
  const [method = '', address = ''] = route.split(' ');
  const url = new URL(address, 'http://localhost');
  const handler = routes[`${method} ${url.pathname}`];
  if (handler === undefined) throw new Error(`No route ${route}`);
  return handler({ url, body, callerAddress });
}

/** Publishes the good entry with a title, and gives back its id and owner key. */
export async function publish(
  routes: Routes,
  title = 'My song',
): Promise<{ id: string; ownerKey: string }> {
  const reply = await call(routes, 'POST /planet/publish', { ...ENTRY, title });
  // The publish route answers these two strings; the tests on publish check that.
  return reply.body as { id: string; ownerKey: string };
}
