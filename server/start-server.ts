import { createServer } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import express from 'express';
import type { NextFunction, Request, RequestHandler, Response, Router } from 'express';
import { guardBodies } from './body-guard.ts';
import type { Config } from './config.ts';
import { corsHeaders, mayChange } from './cors.ts';
import { NOT_FOUND, statusOfError, writeJson } from './json.ts';
import type { Reply } from './json.ts';
import { limitOpenCalls } from './open-calls.ts';
import { MANY_PARTS, readJson } from './read-body.ts';
import { findHandler } from './routes.ts';
import type { Feature, Handler, RouteRequest, RouterFeature, Routes } from './routes.ts';
import { makeEventsRoute } from './routes/events.ts';
import { makeHealthRoutes } from './routes/health.ts';

// A caller that sends slowly on purpose holds a connection open for nothing. Node's own limits are 60
// seconds for the headers and 300 for the body; the biggest body fits in these on a slow line.
const SLOWEST_HEADERS_MS = 20_000;
const SLOWEST_BODY_MS = 120_000;
// Each connection takes memory. Enough for a few schools, with live rooms open in every tab.
const MOST_CONNECTIONS = 3_000;
// Projects and prompts are small. Planet and rooms, which take whole saves and files, have limits of their own.
const BODY_SIZE = { mostBytes: 5_000_000, mostParts: MANY_PARTS };
// Why a body was not read, by the status its error carries.
const BODY_REPLIES: readonly Reply[] = [
  { status: 400, body: { error: 'bad-json' } },
  { status: 408, body: { error: 'too-slow' } },
  { status: 413, body: { error: 'too-big' } },
  { status: 415, body: { error: 'packed' } },
  { status: 503, body: { error: 'busy' } },
];
const FORBIDDEN: Reply = { status: 403, body: { error: 'forbidden' } };
const SERVER_ERROR: Reply = { status: 500, body: { error: 'server-error' } };

/** The routes and routers of every feature whose variables are filled in, plus the health route, and the names of those features. */
function listFeatures(config: Config, features: readonly (Feature | RouterFeature)[]) {
  const routes: Record<string, Handler> = {};
  const routers: { path: string; router: Router }[] = [];
  const featuresOn: string[] = [];
  for (const feature of features) {
    if ('makeRouter' in feature) {
      const router = feature.makeRouter(config.environment);
      if (router === null) continue;
      routers.push({ path: feature.path, router });
    } else {
      const featureRoutes = feature.makeRoutes(config.environment);
      if (featureRoutes === null) continue;
      Object.assign(routes, featureRoutes);
    }
    featuresOn.push(feature.name);
  }
  return { routes: { ...routes, ...makeHealthRoutes(featuresOn) }, routers, featuresOn };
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

// Aborts when the connection closes. After a sent answer that changes nothing.
function hangUpSignal(response: ServerResponse): AbortSignal {
  const hangUp = new AbortController();
  response.on('close', () => {
    hangUp.abort();
  });
  return hangUp.signal;
}

async function answerRoute(
  request: IncomingMessage,
  response: ServerResponse,
  handler: Handler,
  trustsProxy: boolean,
): Promise<Reply> {
  const hungUp = hangUpSignal(response);
  // A GET has no body to read, whatever it says.
  const body = request.method === 'GET' ? undefined : await readJson(request, BODY_SIZE);
  return runHandler(handler, {
    url: new URL(request.url ?? '/', 'http://localhost'),
    body,
    callerAddress: callerAddressOf(request, trustsProxy),
    hungUp,
  });
}

function sendReply(request: IncomingMessage, response: ServerResponse, reply: Reply): void {
  writeJson(response, reply, {});
  // The rest of a refused body is never read: hang up once the answer is sent.
  if (BODY_REPLIES.includes(reply)) {
    response.on('finish', () => {
      request.destroy();
    });
  }
}

// Every call gets the CORS headers. The browser asks first before some calls from another page: they are the answer.
function checkCaller(allowedOrigins: readonly string[]): RequestHandler {
  return (request, response, next) => {
    // Strangers' files are only data: no browser may guess another type for them, or run or frame them.
    response.setHeader('x-content-type-options', 'nosniff');
    response.setHeader(
      'content-security-policy',
      "default-src 'none'; frame-ancestors 'none'; sandbox",
    );
    for (const [name, value] of Object.entries(
      corsHeaders(request.headers.origin, allowedOrigins),
    )) {
      response.setHeader(name, value);
    }
    if (request.method === 'OPTIONS') {
      response.status(204).end();
      return;
    }
    const caller = {
      method: request.method,
      contentType: request.headers['content-type'],
      origin: request.headers.origin,
    };
    if (mayChange(caller, allowedOrigins)) next();
    else sendReply(request, response, FORBIDDEN);
  };
}

/** Answers the routes of the features that give plain routes, like health and ai. Any other path goes on. */
function answerOwnRoutes(routes: Routes, trustsProxy: boolean): RequestHandler {
  return (request, response, next) => {
    // No address in it, or none that can be read, like `//`: no route has that path.
    const path = URL.parse(request.originalUrl, 'http://localhost')?.pathname ?? '';
    const handler = findHandler(routes, request.method, path);
    if (handler === undefined) {
      next();
      return;
    }
    answerRoute(request, response, handler, trustsProxy).then((reply) => {
      // A caller that hung up gets no answer.
      if (!response.destroyed) sendReply(request, response, reply);
    }, next);
  };
}

// The reader of bodies marks one it can't take with its status.
function replyForError(error: unknown): Reply {
  const status = statusOfError(error);
  const bodyReply = BODY_REPLIES.find((reply) => reply.status === status);
  if (bodyReply !== undefined) return bodyReply;
  process.stderr.write(`${String(error)}\n`);
  return SERVER_ERROR;
}

// Any error on the way, like a caller hanging up mid-body, ends here so it can never stop the server.
function answerAfterError(
  error: unknown,
  request: Request,
  response: Response,
  next: NextFunction,
) {
  // Once an answer has started, only Express can end it: it closes the connection.
  if (response.headersSent) {
    next(error);
    return;
  }
  if (response.destroyed) return;
  sendReply(request, response, replyForError(error));
}

/** Makes the HTTP server with its routes. Call `listen` on it to start. */
export function makeServer(config: Config, features: readonly (Feature | RouterFeature)[]): Server {
  const { routes, routers, featuresOn } = listFeatures(config, features);
  const app = express();
  app.disable('x-powered-by');
  // Behind a trusted proxy, Express reads the caller's address the same way callerAddressOf does.
  app.set('trust proxy', config.trustsProxy ? 1 : false);
  app.use(checkCaller(config.allowedOrigins));
  app.use(limitOpenCalls());
  app.use(guardBodies());
  app.get('/events', makeEventsRoute(featuresOn));
  app.use(answerOwnRoutes(routes, config.trustsProxy));
  for (const { path, router } of routers) app.use(path, router);
  app.use((request: Request, response: Response) => {
    sendReply(request, response, NOT_FOUND);
  });
  app.use(answerAfterError);
  const timeLimits = { headersTimeout: SLOWEST_HEADERS_MS, requestTimeout: SLOWEST_BODY_MS };
  const server = createServer(timeLimits, app);
  server.maxConnections = MOST_CONNECTIONS;
  return server;
}
