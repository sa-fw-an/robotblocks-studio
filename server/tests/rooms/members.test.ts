import { connect } from 'node:net';
import { expect, test, vi } from 'vitest';
import {
  callAs,
  eventsUrl,
  get,
  join,
  makeRoom,
  nextNamed,
  openStream,
  post,
  sendSteps,
  startRooms,
  stopClock,
} from './room-server.ts';

const FORBIDDEN = { status: 403, body: { error: 'forbidden' } };
const NO_ROOM = { status: 404, body: { error: 'no-room' } };
const MEMBER_ROUTES = [
  'steps',
  'snapshot',
  'leave',
  'assets',
  'place',
  'answer',
  'access',
  'remove',
];
const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;

test('rooms are off until ROOMS is on', async () => {
  const address = await startRooms({ ROOMS: '' });

  expect((await post(address, { name: 'Ada', project: '{}' })).status).toBe(404);
});

test('a stream starts with who is here, oldest member first, and tells each change', async () => {
  const address = await startRooms();
  const ada = await makeRoom(address);
  const stream = await openStream(address, ada);
  const adaShown = { member: ada.member, name: 'Ada', color: 0 };
  const room = { host: ada.member, access: 'open' };
  expect(await stream.next()).toEqual({ name: 'members', data: { members: [adaShown], ...room } });
  expect(await stream.next()).toEqual({ name: 'asking', data: { waiting: [] } });

  const { me: ben } = await join(address, ada.room);
  const benShown = { member: ben.member, name: 'Ben', color: 1 };
  expect((await stream.next())?.data).toEqual({ members: [adaShown, benShown], ...room });

  await callAs(address, ben, 'leave');
  expect((await stream.next())?.data).toEqual({ members: [adaShown], ...room });
});

test('nobody is ever sent the key of someone else', async () => {
  const address = await startRooms();
  const ada = await makeRoom(address);
  const stream = await openStream(address, ada);
  const { me: ben, body } = await join(address, ada.room);
  await stream.next();

  expect(JSON.stringify(await nextNamed(stream, 'members'))).not.toContain(ben.key);
  expect(JSON.stringify(body)).not.toContain(ada.key);
});

test('a wrong key, or the key of someone else, is forbidden on every route', async () => {
  const address = await startRooms();
  const ada = await makeRoom(address);
  const { me: ben } = await join(address, ada.room);
  const fake = { ...ada, key: ben.key };

  for (const route of MEMBER_ROUTES) {
    expect(await callAs(address, fake, route)).toEqual(FORBIDDEN);
    expect(await callAs(address, { ...ada, key: 'short' }, route)).toEqual(FORBIDDEN);
  }
  expect(await get(eventsUrl(address, fake, 0))).toEqual(FORBIDDEN);
  const { room, member, key } = fake;
  expect(await get(`${address}/${room}/assets/any?member=${member}&key=${key}`)).toEqual(FORBIDDEN);
});

test('a room that does not exist answers no-room on every route', async () => {
  const address = await startRooms();
  const nobody = { room: 'nothing', member: 'a', key: 'b' };

  for (const route of ['join', ...MEMBER_ROUTES]) {
    expect(await callAs(address, nobody, route)).toEqual(NO_ROOM);
  }
  expect(await get(eventsUrl(address, nobody, 0))).toEqual(NO_ROOM);
});

test('an error on the way is never written with a key in it', async () => {
  const address = await startRooms();
  const ada = await makeRoom(address);
  const written = vi.spyOn(process.stderr, 'write').mockReturnValue(true);

  const broken = await post(`${address}/${ada.room}/steps`, `{"key":"${ada.key}",`);
  const badPath = await get(`${address}/%E0/events?key=${ada.key}`);

  expect(written).not.toHaveBeenCalled();
  written.mockRestore();
  expect(broken).toEqual({ status: 400, body: { error: 'bad-request' } });
  expect(badPath).toEqual({ status: 400, body: { error: 'bad-request' } });
});

test.each([[''], ['   '], ['x'.repeat(41)], [7]])('the name %j is refused', async (name) => {
  const address = await startRooms();
  const ada = await makeRoom(address);

  expect((await post(address, { name, project: '{}' })).status).toBe(400);
  expect((await post(`${address}/${ada.room}/join`, { name })).status).toBe(400);
});

test.each([[''], ['-1'], ['1.5'], ['text'], ['5']])('after=%s is a bad request', async (after) => {
  const address = await startRooms();
  const ada = await makeRoom(address);

  expect((await get(eventsUrl(address, ada, 0).replace(/0$/, after))).status).toBe(400);
});

test('the eleventh person finds the room full', async () => {
  const address = await startRooms();
  const ada = await makeRoom(address);
  for (let count = 0; count < 9; count += 1) await join(address, ada.room);

  expect((await join(address, ada.room)).body).toEqual({ error: 'room-full' });
});

test('leaving ends your own streams and your key', async () => {
  const address = await startRooms();
  const ada = await makeRoom(address);
  const stream = await openStream(address, ada);
  await stream.next();

  await callAs(address, ada, 'leave');

  expect(await nextNamed(stream, 'ended')).toEqual({ name: 'ended', data: {} });
  expect(await stream.next()).toBeUndefined();
  expect(await sendSteps(address, ada, 0, ['a'])).toEqual(FORBIDDEN);
});

test('a third stream of one member closes their oldest', async () => {
  const address = await startRooms();
  const ada = await makeRoom(address);
  const oldest = await openStream(address, ada);
  await nextNamed(oldest, 'asking');
  const second = await openStream(address, ada);
  const third = await openStream(address, ada);

  await expect(oldest.next()).rejects.toThrow('terminated');
  await sendSteps(address, ada, 0, ['a']);
  for (const stream of [second, third]) {
    expect((await nextNamed(stream, 'step')).data.seq).toBe(1);
  }
});

test('a member with no open stream and no call for a minute has left, and one with a stream stays', async () => {
  stopClock();
  const address = await startRooms();
  const ada = await makeRoom(address);
  const { me: ben } = await join(address, ada.room);
  const stream = await openStream(address, ada);
  await stream.next();

  vi.advanceTimersByTime(55 * SECOND_MS);
  expect((await sendSteps(address, ben, 0, [])).status).toBe(200);
  vi.advanceTimersByTime(55 * SECOND_MS);
  // Two minutes without a stream, like while sending many files: each call shows Ben is still here.
  expect((await sendSteps(address, ben, 0, [])).status).toBe(200);
  vi.advanceTimersByTime(MINUTE_MS);

  expect(await sendSteps(address, ben, 0, [])).toEqual(FORBIDDEN);
  expect((await sendSteps(address, ada, 0, [])).status).toBe(200);
  const left = await nextNamed(stream, 'members');
  expect(left.data.members).toHaveLength(1);
});

test('a member whose stream is cut has a minute to come back', async () => {
  stopClock();
  const address = await startRooms();
  const ada = await makeRoom(address);
  const stream = await openStream(address, ada);
  vi.advanceTimersByTime(2 * MINUTE_MS);
  stream.close();
  // The server has seen the cut by the time it has answered this.
  await join(address, ada.room);

  vi.advanceTimersByTime(55 * SECOND_MS);

  expect((await sendSteps(address, ada, 0, [])).status).toBe(200);
});

test('a room ends ten minutes after the last person leaves, not before', async () => {
  stopClock();
  const address = await startRooms({ ROOMS_MOST_ROOMS: '1' });
  const ada = await makeRoom(address);
  await openStream(address, ada);
  vi.advanceTimersByTime(10 * MINUTE_MS);
  await callAs(address, ada, 'leave');

  vi.advanceTimersByTime(10 * MINUTE_MS - 5 * SECOND_MS);
  expect((await post(address, { name: 'Ada', project: '{}' })).body).toEqual({
    error: 'server-full',
  });
  vi.advanceTimersByTime(5 * SECOND_MS);

  expect((await join(address, ada.room)).body).toEqual({ error: 'no-room' });
  expect((await post(address, { name: 'Ada', project: '{}' })).status).toBe(201);
});

test('a stream pings every 25 seconds', async () => {
  stopClock();
  const address = await startRooms();
  const stream = await openStream(address, await makeRoom(address));
  await stream.next();

  vi.advanceTimersByTime(25 * SECOND_MS);

  expect(await nextNamed(stream, 'ping')).toEqual({ name: 'ping', data: {} });
});

test('a stream whose reader takes nothing between two pings is closed', async () => {
  stopClock();
  const address = await startRooms();
  const ada = await makeRoom(address);
  const url = new URL(eventsUrl(address, ada, 0));
  const socket = connect(Number(url.port), url.hostname);
  const isClosed = new Promise((resolve) => socket.on('close', resolve));
  socket.on('error', () => undefined);
  socket.write(`GET ${url.pathname}${url.search} HTTP/1.1\r\nHost: x\r\n\r\n`);
  await new Promise((resolve) => socket.once('data', resolve));
  socket.pause();
  // More than the computer's own network buffers hold.
  const step = { text: 'x'.repeat(1_000_000) };
  for (const after of [0, 9]) {
    const steps = Array.from({ length: 9 }, (_item, index) => ({ id: `${after + index}`, step }));
    expect((await callAs(address, ada, 'steps', { after, steps })).status).toBe(200);
  }

  vi.advanceTimersByTime(50 * SECOND_MS);
  socket.resume();

  await isClosed;
  expect(socket.bytesRead).toBeLessThan(18_000_000);
});
