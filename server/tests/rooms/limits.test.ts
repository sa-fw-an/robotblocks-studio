import { createHash, randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { connect } from 'node:net';
import { gzipSync } from 'node:zlib';
import { expect, onTestFinished, test, vi } from 'vitest';
import { readServerLimits } from '../../rooms/room-limits.ts';
import { makeAnswers } from '../../rooms/send-answer.ts';
import { makeResponseFor } from '../fake-response.ts';
import type { Me } from './room-server.ts';
import {
  callAs,
  get,
  join,
  makeRoom,
  openStream,
  post,
  sendSteps,
  startRooms,
  stopClock,
} from './room-server.ts';

const MEGABYTE = 1024 * 1024;
const ROOM = { name: 'Ada', project: '{}' };
const TOO_BIG = { status: 413, body: { error: 'too-big' } };
const TOO_MANY = { status: 429, body: { error: 'too-many' } };
const SERVER_FULL = { status: 503, body: { error: 'server-full' } };

function sendAsset(address: string, me: Me, bytes: Buffer) {
  const hash = createHash('sha256').update(bytes).digest('hex');
  return callAs(address, me, 'assets', { hash, data: bytes.toString('base64') });
}

test('a file one member sends can be read by another', async () => {
  const address = await startRooms();
  const ada = await makeRoom(address);
  const { me: ben } = await join(address, ada.room);
  // The SHA-256 of `abc` in hex, as the app names a project's file.
  const hash = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';

  const sent = await callAs(address, ada, 'assets', { hash, data: 'YWJj' });

  expect(sent).toEqual({ status: 200, body: {} });
  const url = `${address}/${ben.room}/assets/${hash}?member=${ben.member}&key=${ben.key}`;
  expect(await get(url)).toEqual({ status: 200, body: { data: 'YWJj' } });
});

test('a file whose bytes do not match its hash is refused', async () => {
  const address = await startRooms();
  const ada = await makeRoom(address);

  const answer = await callAs(address, ada, 'assets', { hash: 'a'.repeat(64), data: 'YWJj' });

  expect(answer).toEqual({ status: 400, body: { error: 'bad-request' } });
});

test('a file nobody has sent is not found, which is not the same as no room', async () => {
  const address = await startRooms();
  const ada = await makeRoom(address);

  const url = `${address}/${ada.room}/assets/nothing?member=${ada.member}&key=${ada.key}`;

  expect(await get(url)).toEqual({ status: 404, body: { error: 'not-found' } });
});

test('a file may be 5 MB, and one over it is too big', async () => {
  const address = await startRooms();
  const ada = await makeRoom(address);

  expect((await sendAsset(address, ada, Buffer.alloc(5 * MEGABYTE))).status).toBe(200);
  expect(await sendAsset(address, ada, Buffer.alloc(5 * MEGABYTE + 1))).toEqual(TOO_BIG);
});

test('a room holds 30 MB of files, and the same file again costs nothing', async () => {
  const address = await startRooms();
  const ada = await makeRoom(address);
  const files = Array.from({ length: 6 }, (_item, index) => Buffer.alloc(5 * MEGABYTE, index));
  for (const file of files) expect((await sendAsset(address, ada, file)).status).toBe(200);

  expect(await sendAsset(address, ada, Buffer.from('more'))).toEqual(TOO_BIG);
  expect((await sendAsset(address, ada, Buffer.alloc(5 * MEGABYTE))).status).toBe(200);
});

test('a room holds only so many files, however small', async () => {
  const address = await startRooms();
  const ada = await makeRoom(address);
  const { me: ben } = await join(address, ada.room);
  for (let index = 0; index < 500; index += 1) {
    const me = index % 2 === 0 ? ada : ben;
    expect((await sendAsset(address, me, randomBytes(8))).status).toBe(200);
  }

  expect(await sendAsset(address, ada, randomBytes(8))).toEqual(TOO_BIG);
});

test('the files of all rooms share one memory limit', async () => {
  const address = await startRooms({ ROOMS_ASSETS_MB: '4', TRUST_PROXY: 'yes' });
  for (const caller of ['10.0.0.1', '10.0.0.2', '10.0.0.3', '10.0.0.4']) {
    const maker = await makeRoom(address, '{}', caller);
    expect((await sendAsset(address, maker, randomBytes(MEGABYTE))).status).toBe(200);
  }

  const last = await makeRoom(address, '{}', '10.0.0.5');

  expect(await sendAsset(address, last, randomBytes(8))).toEqual(SERVER_FULL);
});

test('the rooms one caller made hold at most a quarter of the files', async () => {
  const address = await startRooms({ ROOMS_ASSETS_MB: '4', TRUST_PROXY: 'yes' });
  await sendAsset(address, await makeRoom(address), randomBytes(MEGABYTE));
  const second = await makeRoom(address);
  const other = await makeRoom(address, '{}', '10.0.0.2');

  expect(await sendAsset(address, second, randomBytes(8))).toEqual(SERVER_FULL);
  expect((await sendAsset(address, other, randomBytes(8))).status).toBe(200);
});

test('the rooms one caller made hold at most a quarter of the projects and steps', async () => {
  const address = await startRooms({ ROOMS_PROJECTS_MB: '4', TRUST_PROXY: 'yes' });
  const ada = await makeRoom(address, 'x'.repeat(MEGABYTE - 200));
  await sendSteps(address, ada, 0, ['a']);

  const step = { text: 'x'.repeat(200) };
  const steps = [{ id: 'b', step }];
  expect(await callAs(address, ada, 'steps', { after: 1, steps })).toEqual(SERVER_FULL);
  const project = 'x'.repeat(MEGABYTE + 1);
  expect(await callAs(address, ada, 'snapshot', { seq: 1, project })).toEqual(SERVER_FULL);
  expect(await post(address, { ...ROOM, project: 'x'.repeat(200) })).toEqual(SERVER_FULL);
  expect((await post(address, { ...ROOM, project: 'x'.repeat(200) }, '10.0.0.2')).status).toBe(201);
});

test('a room that ends gives its maker their memory back', async () => {
  stopClock();
  const address = await startRooms({ ROOMS_PROJECTS_MB: '4', ROOMS_ASSETS_MB: '4' });
  const project = 'x'.repeat(MEGABYTE);
  const ada = await makeRoom(address, project.slice(200));
  await sendSteps(address, ada, 0, ['a']);
  await sendAsset(address, ada, randomBytes(MEGABYTE));
  await callAs(address, ada, 'leave');

  vi.advanceTimersByTime(10 * 60 * 1000);

  const next = await makeRoom(address, project);
  expect((await sendAsset(address, next, randomBytes(MEGABYTE))).status).toBe(200);
});

test('a project over 5 MB is too big, and a body far over it is not even read', async () => {
  const address = await startRooms();

  const justOver = 'x'.repeat(5 * MEGABYTE + 1);
  expect(await post(address, { ...ROOM, project: justOver })).toEqual(TOO_BIG);
  const farOver = 'x'.repeat(11 * MEGABYTE);
  // The server hangs up without reading it all, so the caller sees the 413 or a closed connection.
  const answer = await post(address, { ...ROOM, project: farOver }).catch(() => TOO_BIG);
  expect(answer).toEqual(TOO_BIG);
});

test('the server holds only as many rooms as its settings say', async () => {
  const address = await startRooms({ ROOMS_MOST_ROOMS: '2' });
  await makeRoom(address);
  await makeRoom(address);

  expect(await post(address, ROOM)).toEqual(SERVER_FULL);
});

test('one caller may make only so many rooms, and another caller still can', async () => {
  const address = await startRooms({ TRUST_PROXY: 'yes' });
  for (let count = 0; count < 100; count += 1) {
    expect((await post(address, ROOM, '10.0.0.1')).status).toBe(201);
  }

  expect(await post(address, ROOM, '10.0.0.1')).toEqual(TOO_MANY);
  expect((await post(address, ROOM, '10.0.0.2')).status).toBe(201);
});

test('one caller may have only so many rooms at once, however slowly they make them', async () => {
  stopClock();
  const address = await startRooms();
  for (let count = 0; count < 100; count += 1) {
    // Past the limit on making rooms quickly.
    if (count === 50) vi.advanceTimersByTime(10 * 60 * 1000);
    // An open stream keeps a room from ending.
    await openStream(address, await makeRoom(address));
  }

  expect(await post(address, ROOM)).toEqual(TOO_MANY);
});

test('big answers wait while too much is still unread, and small ones do not', () => {
  const { send, sendBig } = makeAnswers({ perCaller: 10, total: 1000 });
  const makeResponse = () => makeResponseFor('10.0.0.1');
  const reply = () => ({ status: 200, body: 'more than 10 bytes' });
  const unread = makeResponse();
  sendBig(unread, reply);

  const refused = makeResponse();
  sendBig(refused, reply);
  const small = makeResponse();
  const other = makeResponseFor('10.0.0.2');
  sendBig(other, reply);
  send(small, reply);
  for (const response of [unread, refused, small, other]) response.emit('close');
  const later = makeResponse();
  sendBig(later, reply);

  expect([refused.statusCode, small.statusCode, later.statusCode]).toEqual([503, 200, 200]);
  // Another caller has a share of their own.
  expect(other.statusCode).toBe(200);
});

test('one caller may try only so many room codes in a minute', async () => {
  const address = await startRooms();
  for (let count = 0; count < 120; count += 1) {
    expect((await post(`${address}/guess${count}/join`, { name: 'Ben' })).status).toBe(404);
  }

  expect(await post(`${address}/guess/join`, { name: 'Ben' })).toEqual(TOO_MANY);
});

test('after too many refused calls, a caller is turned away before the body is read', async () => {
  stopClock();
  const address = await startRooms({ TRUST_PROXY: 'yes' });
  const ada = await makeRoom(address);
  const steps = `${address}/${ada.room}/steps`;
  const mine = { ...ada, after: 0, steps: [] };
  // Half with a wrong key, half with a body that can't be read.
  for (let count = 0; count < 50; count += 1) {
    expect((await post(steps, { ...mine, key: 'wrong' })).status).toBe(403);
    expect((await post(steps, '{')).status).toBe(400);
  }

  // Read, this body would give 400.
  expect(await post(steps, '{')).toEqual(TOO_MANY);
  expect((await post(steps, mine, '10.0.0.2')).status).toBe(200);
  vi.advanceTimersByTime(60 * 1000);
  expect((await post(steps, '{')).status).toBe(400);
});

test('the limits of the whole server have safe defaults', () => {
  expect(readServerLimits({})).toEqual({
    rooms: 500,
    projectBytes: 500 * MEGABYTE,
    assetBytes: 300 * MEGABYTE,
  });
});

test('a limit that is not a whole number stops the server from starting', () => {
  expect(() => readServerLimits({ ROOMS_MOST_ROOMS: 'many' })).toThrow('ROOMS_MOST_ROOMS');
});

test('a body that goes quiet is answered as too slow, and its connection closes', async () => {
  const { port, pathname } = new URL(await startRooms());
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  onTestFinished(() => {
    vi.useRealTimers();
  });
  const socket = connect(Number(port), '127.0.0.1');
  let answer = '';
  socket.on('data', (part) => {
    answer += String(part);
  });
  const isClosed = once(socket, 'close');
  socket.write(`POST ${pathname} HTTP/1.1\r\nHost: x\r\nContent-Type: application/json\r\n`);
  socket.write('Content-Length: 100\r\n\r\n{');
  // The server is waiting for the rest once its timer runs.
  await expect.poll(() => vi.getTimerCount()).toBe(1);

  vi.advanceTimersByTime(10_000);
  await isClosed;

  expect(answer).toMatch(/^HTTP\/1.1 408 .*"too-slow"/s);
});

test('a slow body is read to its end as long as more of it keeps coming', async () => {
  const address = await startRooms();
  const { port, pathname } = new URL(address);
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  onTestFinished(() => {
    vi.useRealTimers();
  });
  const socket = connect(Number(port), '127.0.0.1');
  const body = JSON.stringify(ROOM);
  socket.write(`POST ${pathname} HTTP/1.1\r\nHost: x\r\nContent-Type: application/json\r\n`);
  socket.write(`Content-Length: ${body.length}\r\n\r\n{`);
  await expect.poll(() => vi.getTimerCount()).toBe(1);

  vi.advanceTimersByTime(9000);
  socket.write(body.slice(1, 5));
  // The server has read that part by the time it has answered this.
  await get(`${address}/none`);
  vi.advanceTimersByTime(9000);
  socket.write(body.slice(5));

  expect(String(await once(socket, 'data'))).toContain('HTTP/1.1 201');
});

test('a packed body is refused, so a small one can never fill the memory', async () => {
  const address = await startRooms();

  const response = await fetch(address, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'content-encoding': 'gzip' },
    body: gzipSync(JSON.stringify(ROOM)),
  });

  expect(response.status).toBe(415);
});

test('a room with a body of very many parts is refused', async () => {
  const address = await startRooms();

  const answer = await post(address, { ...ROOM, more: Array.from({ length: 300 }, () => ({})) });

  expect(answer).toEqual(TOO_BIG);
});
