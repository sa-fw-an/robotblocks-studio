import type { IncomingMessage, ServerResponse } from 'node:http';

// Projects and prompts are small; anything bigger is refused before it is read in full.
const MOST_BODY_BYTES = 5_000_000;

/** A value JSON can hold. */
export type JsonValue =
  null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };

/** What a route answers: an HTTP status and a JSON body. */
export type Reply = { status: number; body: JsonValue };

/** A request's body: its JSON value, nothing, or why it can't be read. */
export type RequestBody =
  | { kind: 'json'; value: JsonValue }
  | { kind: 'empty' }
  | { kind: 'bad-json' }
  | { kind: 'too-big' };

/** Sends a reply as JSON, with the extra headers given, like the CORS ones. */
export function writeJson(
  response: ServerResponse,
  reply: Reply,
  headers: Readonly<Record<string, string>>,
): void {
  response.writeHead(reply.status, { ...headers, 'content-type': 'application/json' });
  response.end(JSON.stringify(reply.body));
}

function parseJson(text: string): RequestBody {
  try {
    // JSON.parse gives back only values JSON can hold.
    return { kind: 'json', value: JSON.parse(text) as JsonValue };
  } catch {
    // A broken body is the caller's mistake: the server answers 400 instead of failing.
    return { kind: 'bad-json' };
  }
}

/** Reads a request's whole body as JSON. A body over the limit is read to its end but not kept. */
export async function readJsonBody(request: IncomingMessage): Promise<RequestBody> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    if (!Buffer.isBuffer(chunk)) continue;
    size += chunk.length;
    if (size <= MOST_BODY_BYTES) chunks.push(chunk);
  }
  if (size > MOST_BODY_BYTES) return { kind: 'too-big' };
  const text = Buffer.concat(chunks).toString('utf8');
  return text === '' ? { kind: 'empty' } : parseJson(text);
}
