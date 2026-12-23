import type { ServerResponse } from 'node:http';

/** A value JSON can hold. */
export type JsonValue =
  null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };

/** What a route answers: an HTTP status and a JSON body. */
export type Reply = { status: number; body: JsonValue };

/** The answer when there is no such route or thing, or others can't see it. */
export const NOT_FOUND: Reply = { status: 404, body: { error: 'not-found' } };

/** One field of a value read from JSON, or undefined when the value is not an object or lacks it. */
export function fieldOf(value: unknown, name: string): unknown {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined;
  if (!Object.hasOwn(value, name)) return undefined;
  // Read from outside: checked just above to be an object that has this field.
  return (value as Record<string, unknown>)[name];
}

/** The HTTP status an error from Express carries, like 413 for a too-big body, or undefined. */
export function statusOfError(error: unknown): unknown {
  // Some of its errors have the status on their class, not on themselves.
  return error instanceof Error && 'status' in error ? error.status : undefined;
}

/** A text read from JSON, trimmed, or undefined when it is not text or is longer than `mostChars` once trimmed. */
export function readTrimmedText(value: unknown, mostChars: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const text = value.trim();
  return text.length <= mostChars ? text : undefined;
}

/** Sends a reply as JSON, with the extra headers given, like the CORS ones. */
export function writeJson(
  response: ServerResponse,
  reply: Reply,
  headers: Readonly<Record<string, string>>,
): void {
  response.writeHead(reply.status, { ...headers, 'content-type': 'application/json' });
  response.end(JSON.stringify(reply.body));
}
