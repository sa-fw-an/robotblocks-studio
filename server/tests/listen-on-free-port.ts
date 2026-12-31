import { Server as HttpServer } from 'node:http';
import type { AddressInfo, Server } from 'node:net';
import { onTestFinished } from 'vitest';

/** Starts a server on a free port of this computer until the test ends, and gives back the port. */
export async function listenOnFreePort(server: Server): Promise<number> {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  onTestFinished(() => {
    // An open connection would keep the server from closing.
    if (server instanceof HttpServer) server.closeAllConnections();
    server.close();
  });
  // A server listening on a port gives its address as an AddressInfo, never as a pipe name.
  return (server.address() as AddressInfo).port;
}
