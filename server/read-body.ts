import type { IncomingMessage } from 'node:http';
import type { RequestHandler } from 'express';
import { hasMemoryFor } from './body-guard.ts';
import { hasTooManyParts } from './json-parts.ts';
import type { JsonValue } from './json.ts';

/** The biggest body a route takes: its bytes, and how many parts, like fields and items, its JSON may hold (200 when left out). */
export type BodySize = { mostBytes: number; mostParts?: number };

// Most bodies are a few texts, and a whole save is one text.
const FEW_PARTS = 200;
/** For a body with a project or steps as JSON inside: many times what a big project holds, and still parsed in a moment. */
export const MANY_PARTS = 300_000;
// A sender that sends nothing for this long has gone, or only holds the connection.
const LONGEST_SILENCE_MS = 10_000;

/** Why a body can't be read, with the HTTP status that says it. */
class BodyError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// A packed body can unpack to a thousand times its size. No browser packs one by itself, so none is taken.
function isPacked(request: IncomingMessage): boolean {
  return (request.headers['content-encoding'] ?? 'identity').toLowerCase() !== 'identity';
}

function readBytes(request: IncomingMessage, mostBytes: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    const stop = (error: Error) => {
      clearTimeout(silence);
      request.pause();
      reject(error);
    };
    const silence = setTimeout(() => {
      stop(new BodyError(408, 'too-slow'));
    }, LONGEST_SILENCE_MS);
    // With no text encoding set, a request gives its body as Buffers.
    request.on('data', (chunk: Buffer) => {
      size += chunk.length;
      silence.refresh();
      if (size > mostBytes) stop(new BodyError(413, 'too-big'));
      else if (hasMemoryFor(request, chunk.length)) chunks.push(chunk);
      else stop(new BodyError(503, 'busy'));
    });
    request.on('end', () => {
      clearTimeout(silence);
      resolve(Buffer.concat(chunks));
    });
    request.on('error', stop);
  });
}

function parseJson(bytes: Buffer): JsonValue {
  try {
    // JSON.parse gives back only values JSON can hold.
    return JSON.parse(bytes.toString('utf8')) as JsonValue;
  } catch {
    throw new BodyError(400, 'bad-json');
  }
}

/** Reads a call's whole body as JSON, or undefined when it has none. Throws an error with an HTTP status, and stops reading, as soon as the body is not one the route takes. */
export async function readJson(
  request: IncomingMessage,
  { mostBytes, mostParts = FEW_PARTS }: BodySize,
): Promise<JsonValue | undefined> {
  if (isPacked(request)) throw new BodyError(415, 'packed');
  if (Number(request.headers['content-length']) > mostBytes) throw new BodyError(413, 'too-big');
  const bytes = await readBytes(request, mostBytes);
  if (bytes.length === 0) return undefined;
  if (hasTooManyParts(bytes, mostParts)) throw new BodyError(413, 'too-big');
  return parseJson(bytes);
}

/** Puts a call's JSON body in `request.body`, for the routers. */
export function jsonBody(size: BodySize): RequestHandler {
  return async (request, _response, next) => {
    request.body = await readJson(request, size);
    next();
  };
}
