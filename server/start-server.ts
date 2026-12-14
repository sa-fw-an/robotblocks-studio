import { createServer } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import type { Config } from './config.ts';
import { corsHeaders } from './cors.ts';
import { readJsonBody, writeJson } from './json.ts';
import type { Reply } from './json.ts';
import { findHandler } from './routes.ts';
import type { Feature, Handler, RouteRequest, Routes } from './routes.ts';
import { makeHealthRoutes } from './routes/health.ts';

const NOT_FOUND: Reply = { status: 404, body: { error: 'not-found' } };
const BAD_JSON: Reply = { status: 400, body: { error: 'bad-json' } };
const TOO_BIG: Reply = { status: 413, body: { error: 'too-big' } };
const SERVER_ERROR: Reply = { status: 500, body: { error: 'server-error' } };

/** The health route plus the routes of every feature whose variables are filled in. */
function listRoutes(config: Config, features: readonly Feature[]): Routes {
  const routes: Record<string, Handler> = {};
  const featuresOn: string[] = [];
  for (const feature of features) {
    const featureRoutes = feature.makeRoutes(config.environment);
    if (featureRoutes === null) continue;
    Object.assign(routes, featureRoutes);
    featuresOn.push(feature.name);
  }
  return { ...routes, ...makeHealthRoutes(featuresOn) };
}

// The server is where a route's error ends: it answers 500 and writes the error for whoever runs it.
async function runHandler(handler: Handler, request: RouteRequest): Promise<Reply> {
  try {
    return await handler(request);
  } catch (error) {
    process.stderr.write(`${String(error)}\n`);
    return SERVER_ERROR;
  }
}

async function answerRoute(request: IncomingMessage, routes: Routes): Promise<Reply> {
  const url = new URL(request.url ?? '/', 'http://localhost');
  const handler = findHandler(routes, request.method ?? 'GET', url.pathname);
  if (handler === undefined) return NOT_FOUND;
  const body = await readJsonBody(request);
  if (body.kind === 'bad-json') return BAD_JSON;
  if (body.kind === 'too-big') return TOO_BIG;
  return runHandler(handler, {
    url,
    body: body.kind === 'json' ? body.value : undefined,
    // A closed connection has no address; it gets no answer anyway.
    callerAddress: request.socket.remoteAddress ?? '',
  });
}

async function answer(
  request: IncomingMessage,
  response: ServerResponse,
  config: Config,
  routes: Routes,
) {
  const headers = corsHeaders(request.headers.origin, config.allowedOrigins);
  // The browser asks first before some calls from another page: the CORS headers are the answer.
  if (request.method === 'OPTIONS') {
    response.writeHead(204, headers).end();
    return;
  }
  writeJson(response, await answerRoute(request, routes), headers);
}

/** Makes the HTTP server with its routes. Call `listen` on it to start. */
export function makeServer(config: Config, features: readonly Feature[]): Server {
  const routes = listRoutes(config, features);
  return createServer((request, response) => {
    void answer(request, response, config, routes);
  });
}
