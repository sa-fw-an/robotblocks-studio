import type { Routes } from '../routes.ts';

/** `GET /health`: says the server is up, and which features are on. */
export function makeHealthRoutes(featureNames: readonly string[]): Routes {
  return {
    'GET /health': () =>
      Promise.resolve({ status: 200, body: { ok: true, features: [...featureNames] } }),
  };
}
