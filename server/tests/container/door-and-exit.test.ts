import { once } from 'node:events';
import { createServer, request } from 'node:http';
import { connect } from 'node:net';
import type { AddressInfo, Server, Socket } from 'node:net';
import { promisify } from 'node:util';
import { afterEach, expect, test } from 'vitest';
import { makeDoor } from '../../container/door.ts';
import { makeExit, readHosts } from '../../container/exit.ts';

const running: Server[] = [];

afterEach(() => {
  for (const server of running.splice(0)) server.close();
});

async function listen(server: Server): Promise<number> {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  running.push(server);
  // A server listening on a port gives its address as an AddressInfo, never as a pipe name.
  return (server.address() as AddressInfo).port;
}

const startWeb = () => listen(createServer((_request, response) => response.end('hello')));

// Asks the exit for a way to `place`, and gives the status it answers.
function askFor(port: number, place: string): Promise<number | undefined> {
  return new Promise((resolve, reject) => {
    const asking = request({ port, host: '127.0.0.1', method: 'CONNECT', path: place });
    asking.on('connect', (response, socket) => {
      socket.destroy();
      resolve(response.statusCode);
    });
    asking.on('error', reject);
    asking.end();
  });
}

test('the door hands a call to the server, and its answer back', async () => {
  const door = await listen(makeDoor('127.0.0.1', await startWeb()));

  const response = await fetch(`http://127.0.0.1:${door}`);

  expect(await response.text()).toBe('hello');
});

test('the exit opens a way only to the hosts named, only by https', async () => {
  const web = await startWeb();
  const goToWeb = (_port: number, _host: string, done: () => void) =>
    connect(web, '127.0.0.1', done);
  const exit = await listen(makeExit(['ai.example.org'], goToWeb as typeof connect));

  expect(await askFor(exit, 'ai.example.org:443')).toBe(200);
  expect(await askFor(exit, 'ai.example.org:22')).toBe(403);
  expect(await askFor(exit, 'evil-ai.example.org:443')).toBe(403);
  expect(await askFor(exit, '192.168.1.1:443')).toBe(403);
  expect((await fetch(`http://127.0.0.1:${exit}/ai.example.org`)).status).toBe(403);
});

test('an exit with no hosts named lets nothing out', () => {
  expect(readHosts('')).toEqual([]);
  expect(readHosts(' a.test , b.test,')).toEqual(['a.test', 'b.test']);
});

test('a caller who hangs up while being refused does not stop the exit', async () => {
  const exit = makeExit([]);
  const port = await listen(exit);
  // Gives the exit a connection that breaks, as a reset one does.
  exit.prependOnceListener('connect', (_request, caller: Socket) => {
    setImmediate(() => caller.emit('error', new Error('ECONNRESET')));
  });

  await askFor(port, 'a.test:443').catch(() => undefined);

  expect(await askFor(port, 'a.test:443')).toBe(403);
});

test('the door cuts off a caller who asks for a lot and reads none of it', async () => {
  const web = await listen(
    createServer((_request, response) => response.end(Buffer.alloc(20_000_000))),
  );
  const door = makeDoor('127.0.0.1', web, 50);
  const port = await listen(door);
  const isIn = once(door, 'connection');
  const caller = connect(port, '127.0.0.1', () =>
    caller.write('GET / HTTP/1.1\r\nhost: a\r\n\r\n'),
  );
  caller.on('error', () => undefined);
  caller.pause();
  const countOpen = () => promisify(door.getConnections.bind(door))();
  await isIn;

  await expect.poll(countOpen).toBe(0);
  caller.destroy();
});

test('the door lets a caller who reads slowly but steadily finish', async () => {
  const size = 3_000_000;
  const web = await listen(createServer((_request, response) => response.end(Buffer.alloc(size))));
  const port = await listen(makeDoor('127.0.0.1', web, 200));
  const answer = await fetch(`http://127.0.0.1:${port}`);
  let read = 0;
  for await (const part of answer.body ?? []) {
    read += (part as Uint8Array).length;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }

  expect(read).toBe(size);
});
