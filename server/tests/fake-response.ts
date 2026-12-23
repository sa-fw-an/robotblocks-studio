import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';
import type { Response } from 'express';

/** The answer to a call from this address, that nobody reads: it is over when a test emits `close`. */
export function makeResponseFor(address: string): Response {
  const request = Object.assign(new IncomingMessage(new Socket()), { ip: address });
  // Of all Express adds, counting answers uses only the caller's address.
  return new ServerResponse(request) as unknown as Response;
}
