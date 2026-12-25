import { connect, createServer } from 'node:net';
import type { Server, Socket } from 'node:net';
import { pipeline } from 'node:stream';

// As many as the server itself takes.
const MOST_CONNECTIONS = 3_000;
const PUBLIC_PORT = 8787;
// What each side of a connection may keep in memory here. compose.yaml keeps the system's own share as small.
const BUFFER_BYTES = 16 * 1024;
const CHECK_EVERY_MS = 15_000;
// A caller with bytes waiting must take at least this much between two checks: about the slowest phone line.
const LEAST_BYTES_TAKEN = 30_000;

/** Cuts off a caller who asks for a lot and hardly reads it, so unread answers can't fill the door's memory. */
function dropSlowReader(caller: Socket, checkEveryMs: number): void {
  let takenBefore = 0;
  let wasWaiting = false;
  const check = setInterval(() => {
    const taken = caller.bytesWritten - caller.writableLength;
    const isWaiting = caller.writableLength > 0;
    if (isWaiting && wasWaiting && taken - takenBefore < LEAST_BYTES_TAKEN) caller.destroy();
    takenBefore = taken;
    wasWaiting = isWaiting;
  }, checkEveryMs).unref();
  caller.on('close', () => {
    clearInterval(check);
  });
}

/** The door: the only way in from outside. It hands every byte on to the server at `host`, unread. */
export function makeDoor(host: string, port: number, checkEveryMs = CHECK_EVERY_MS): Server {
  // Its own line: Node takes `highWaterMark` here too, but its types leave it out.
  const toServer = { port, host, highWaterMark: BUFFER_BYTES };
  const door = createServer({ highWaterMark: BUFFER_BYTES }, (caller) => {
    const server = connect(toServer);
    dropSlowReader(caller, checkEveryMs);
    pipeline(caller, server, caller, () => {
      // Either side hung up, and pipeline has closed the other: nothing is left to do.
    });
  });
  door.maxConnections = MOST_CONNECTIONS;
  return door;
}

if (import.meta.main) {
  // compose.yaml gives the door of the reports page its own port.
  const port = Number(process.env.DOOR_PORT ?? PUBLIC_PORT);
  makeDoor('server', port).listen(port);
}
