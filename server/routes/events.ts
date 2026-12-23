import type { RequestHandler } from 'express';
import { callerGroup } from '../caller-group.ts';
import { writeJson } from '../json.ts';

/** The app calls a connection lost after 60 seconds of quiet, so a ping comes well before that. */
export const PING_EVERY_MS = 25_000;

/** The most connections one caller may hold open at once: a few classes behind one school address, with some tabs to spare. */
export const MOST_OPEN_CONNECTIONS = 300;

/** One event in the browser's event stream format: its name, then its data, then a blank line. */
export function eventText(name: string, data: object): string {
  return `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
}

/** `GET /events`: a connection the app keeps open. It says `hello` with the features that are on, then `ping` every 25 seconds. */
export function makeEventsRoute(featureNames: readonly string[]): RequestHandler {
  const openCounts = new Map<string, number>();
  return (request, response) => {
    // Express reads the caller's address, from the proxy's header only when TRUST_PROXY says so.
    const caller = callerGroup(request.ip ?? '');
    const openCount = openCounts.get(caller) ?? 0;
    if (openCount >= MOST_OPEN_CONNECTIONS) {
      writeJson(response, { status: 429, body: { error: 'too-many' } }, {});
      return;
    }
    openCounts.set(caller, openCount + 1);
    // The CORS headers set before are kept: writeHead adds these to them.
    response.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
    response.write(eventText('hello', { features: featureNames }));
    const pinger = setInterval(() => {
      response.write(eventText('ping', {}));
    }, PING_EVERY_MS);
    response.on('close', () => {
      clearInterval(pinger);
      const stillOpen = (openCounts.get(caller) ?? 1) - 1;
      if (stillOpen === 0) openCounts.delete(caller);
      else openCounts.set(caller, stillOpen);
    });
  };
}
