import { connect, createServer } from 'node:net';
import type { Server } from 'node:net';
import { pipeline } from 'node:stream';

// As many as the server itself takes.
const MOST_CONNECTIONS = 3_000;
const PORT = 8787;

/** The door: the only container the outside can call. It hands every byte on to the server at `host`, unread. */
export function makeDoor(host: string, port: number): Server {
  const door = createServer((caller) => {
    const server = connect(port, host);
    pipeline(caller, server, caller, () => {
      // Either side hung up, and pipeline has closed the other: nothing is left to do.
    });
  });
  door.maxConnections = MOST_CONNECTIONS;
  return door;
}

if (import.meta.main) makeDoor('server', PORT).listen(PORT);
