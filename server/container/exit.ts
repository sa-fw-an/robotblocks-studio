import { createServer } from 'node:http';
import type { Server } from 'node:http';
import { connect } from 'node:net';
import { pipeline } from 'node:stream';

const PORT = 8080;
const HTTPS_PORT = 443;
const REFUSED = 'HTTP/1.1 403 Forbidden\r\ncontent-length: 0\r\nconnection: close\r\n\r\n';
const OPENED = 'HTTP/1.1 200 Connection Established\r\n\r\n';

/** The exit: the server's only way out. It opens a way to the hosts named, by https, and to nothing else.
 * What goes through is encrypted between the server and that host, so the exit never sees a key. */
export function makeExit(allowedHosts: readonly string[], open = connect): Server {
  const exit = createServer((_request, response) => {
    response.writeHead(403).end();
  });
  // A program asks a proxy for https with CONNECT and the place it wants, like `api.example.org:443`.
  exit.on('connect', (request, caller) => {
    const host = allowedHosts.find((name) => request.url === `${name}:${HTTPS_PORT}`);
    // Without this, a caller who hangs up at a bad moment would stop the whole exit.
    caller.on('error', () => caller.destroy());
    if (host === undefined) {
      caller.end(REFUSED);
      return;
    }
    const provider = open(HTTPS_PORT, host, () => caller.write(OPENED));
    pipeline(caller, provider, caller, () => {
      // Either side hung up, and pipeline has closed the other: nothing is left to do.
    });
  });
  return exit;
}

/** The hosts in a list split by commas. An empty list lets nothing out. */
export function readHosts(text: string | undefined): string[] {
  return (text ?? '')
    .split(',')
    .map((host) => host.trim())
    .filter((host) => host !== '');
}

if (import.meta.main) makeExit(readHosts(process.env.ALLOWED_HOSTS)).listen(PORT);
