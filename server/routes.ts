import type { Router } from 'express';
import type { Environment } from './config.ts';
import type { JsonValue, Reply } from './json.ts';

/** What a route gets. The body, already read as JSON, comes from outside: check it. */
export type RouteRequest = {
  url: URL;
  body: JsonValue | undefined;
  // The caller's network address, like `127.0.0.1`.
  callerAddress: string;
  // Aborts when the caller hangs up, to stop long work nobody waits for.
  hungUp: AbortSignal;
};

/** The code that answers one route. */
export type Handler = (request: RouteRequest) => Promise<Reply>;

/** Routes by method and path, like `'GET /health'`. A path has no parts that change: use `?name=` for those. */
export type Routes = Readonly<Record<string, Handler>>;

/** One feature of the server, like asking an AI model. It gives its routes only when its variables are filled in. */
export type Feature = {
  name: string;
  makeRoutes(environment: Environment): Routes | null;
};

/** A feature that brings its own Express router, mounted at `path`, like Planet at `/api/github`. */
export type RouterFeature = {
  name: string;
  path: string;
  makeRouter(environment: Environment): Router | null;
};

/** The handler for a method and path, or undefined when no route matches. */
export function findHandler(routes: Routes, method: string, path: string): Handler | undefined {
  const key = `${method} ${path}`;
  // Only the routes' own keys: never one an object gets by itself, like `constructor`.
  return Object.hasOwn(routes, key) ? routes[key] : undefined;
}
