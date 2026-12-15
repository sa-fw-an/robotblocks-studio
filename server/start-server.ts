import { createServer } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import type { Config } from './config.ts';
import { corsHeaders, mayChange } from './cors.ts';
import { readJsonBody, writeJson } from './json.ts';
import type { Reply } from './json.ts';
import { findHandler } from './routes.ts';
import type { Feature, Handler, RouteRequest, Routes } from './routes.ts';
import { makeHealthRoutes } from './routes/health.ts';

const NOT_FOUND: Reply = { status: 404, body: { error: 'not-found' } };
const BAD_JSON: Reply = { status: 400, body: { error: 'bad-json' } };
const TOO_BIG: Reply = { status: 413, body: { error: 'too-big' } };
const FORBIDDEN: Reply = { status: 403, body: { error: 'forbidden' } };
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

// The caller's network address. A proxy adds the address it saw to the end of X-Forwarded-For, and a
// caller can write anything before it, so only the last one is trusted, and only when TRUST_PROXY says so.
function callerAddressOf(request: IncomingMessage, trustsProxy: boolean): string {
  const forwarded = request.headers['x-forwarded-for'];
  const lastForwarded =
    typeof forwarded === 'string' ? forwarded.split(',').at(-1)?.trim() : undefined;
  if (trustsProxy && lastForwarded !== undefined && lastForwarded !== '') return lastForwarded;
  // A closed connection has no address; it gets no answer anyway.
  return request.socket.remoteAddress ?? '';
}

async function answerRoute(
  request: IncomingMessage,
  routes: Routes,
  trustsProxy: boolean,
): Promise<Reply> {
  const url = new URL(request.url ?? '/', 'http://localhost');
  const handler = findHandler(routes, request.method ?? 'GET', url.pathname);
  if (handler === undefined) return NOT_FOUND;
  const body = await readJsonBody(request);
  if (body.kind === 'bad-json') return BAD_JSON;
  if (body.kind === 'too-big') return TOO_BIG;
  return runHandler(handler, {
    url,
    body: body.kind === 'json' ? body.value : undefined,
    callerAddress: callerAddressOf(request, trustsProxy),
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
  const caller = {
    method: request.method ?? 'GET',
    contentType: request.headers['content-type'],
    origin: request.headers.origin,
  };
  const reply = mayChange(caller, config.allowedOrigins)
    ? await answerRoute(request, routes, config.trustsProxy)
    : FORBIDDEN;
  writeJson(response, reply, headers);
  // The rest of a too-big body is never read: hang up once the answer is sent.
  if (reply === TOO_BIG) {
    response.on('finish', () => {
      request.destroy();
    });
  }
}

// Any error on the way, like a caller hanging up mid-body, ends here so it can never stop the server.
function answerAfterError(response: ServerResponse, error: unknown): void {
  process.stderr.write(`${String(error)}\n`);
  if (response.headersSent || response.destroyed) return;
  writeJson(response, SERVER_ERROR, {});
}

/** Makes the HTTP server with its routes. Call `listen` on it to start. */
export function makeServer(config: Config, features: readonly Feature[]): Server {
  const routes = listRoutes(config, features);
  return createServer((request, response) => {
    answer(request, response, config, routes).catch((error: unknown) => {
      answerAfterError(response, error);
    });
  });
}
