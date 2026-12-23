import { EventEmitter } from 'node:events';
import type { IncomingMessage } from 'node:http';
import { PassThrough } from 'node:stream';
import { gzipSync } from 'node:zlib';
import { afterEach, expect, test, vi } from 'vitest';
import { hasTooManyParts } from '../json-parts.ts';
import { readJson } from '../read-body.ts';

afterEach(() => {
  vi.useRealTimers();
});

// A stream with headers is all readJson uses of a request.
function requestWith(body: Buffer | string, headers: Record<string, string> = {}) {
  const request = Object.assign(new PassThrough(), { headers });
  request.end(body);
  return request as unknown as IncomingMessage;
}

test('a packed body is refused with 415 and never unpacked', async () => {
  const request = requestWith(gzipSync('{}'), { 'content-encoding': 'gzip' });

  await expect(readJson(request, { mostBytes: 100 })).rejects.toMatchObject({ status: 415 });
});

test('a small body of very many parts is refused with 413 and never parsed', async () => {
  const parse = vi.spyOn(JSON, 'parse');

  const reading = readJson(requestWith(`[${'{},'.repeat(1000)}{}]`), { mostBytes: 10_000 });

  await expect(reading).rejects.toMatchObject({ status: 413 });
  expect(parse).not.toHaveBeenCalled();
  parse.mockRestore();
});

test('signs inside a text are not parts', () => {
  expect(hasTooManyParts(Buffer.from('{"save":"{},{},[\\"[[,"}'), 1)).toBe(false);
  expect(hasTooManyParts(Buffer.from('{"save":[1,2]}'), 1)).toBe(true);
});

test('a body that stops coming for ten seconds is given up on', async () => {
  vi.useFakeTimers();
  // The caller sends its start, and nothing more.
  const request = Object.assign(new EventEmitter(), { headers: {}, pause: () => undefined });
  const reading = readJson(request as unknown as IncomingMessage, { mostBytes: 100 });
  const refused = expect(reading).rejects.toMatchObject({ status: 408 });
  request.emit('data', Buffer.from('{'));

  vi.advanceTimersByTime(10_000);

  await refused;
});
