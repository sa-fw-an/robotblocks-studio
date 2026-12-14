import type { Environment } from './config.ts';
import type { JsonValue, Reply } from './json.ts';

/** What a route gets: the address it was called at, the body already read as JSON, and the caller's IP address. The body comes from outside: check it. */
export type Request = { url: URL; body: JsonValue | undefined; ip: string };

/** The code that answers one route. */
export type Handler = (request: Request) => Promise<Reply>;

/** Routes by method and path, like `'GET /health'`. A path has no parts that change: use `?name=` for those. */
export type Routes = Readonly<Record<string, Handler>>;

/** One feature of the server, like sharing projects. It gives its routes only when its variables are filled in. */
export type Feature = {
  name: string;
  makeRoutes(environment: Environment): Routes | null;
};

/** The handler for a method and path, or undefined when no route matches. */
export function findHandler(routes: Routes, method: string, path: string): Handler | undefined {
  const key = `${method} ${path}`;
  // Only the routes' own keys: never one an object gets by itself, like `constructor`.
  return Object.hasOwn(routes, key) ? routes[key] : undefined;
}
