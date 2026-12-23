import { connect } from 'node:net';
import { expect, test } from 'vitest';
import {
  callAs,
  eventsUrl,
  join,
  makeRoom,
  nextNamed,
  openStream,
  post,
  sendSteps,
  startRooms,
} from './room-server.ts';

const HERE = { x: 10, y: -2.5, blocks: ['block-1'] };

async function startPair() {
  const address = await startRooms();
  const ada = await makeRoom(address);
  const { me: ben } = await join(address, ada.room);
  return { address, ada, ben };
}

test('a place goes to the others, and not to the one who sent it', async () => {
  const { address, ada, ben } = await startPair();
  const adaStream = await openStream(address, ada);
  const benStream = await openStream(address, ben);
  for (const stream of [adaStream, benStream]) await nextNamed(stream, 'places');

  expect(await callAs(address, ada, 'place', { place: HERE })).toEqual({ status: 204, body: {} });

  const told = await nextNamed(benStream, 'places');
  expect(told.data).toEqual({ places: { [ada.member]: HERE } });
  await sendSteps(address, ada, 0, ['a']);
  expect((await adaStream.next())?.name).toBe('step');
});

test('someone who joins gets every place there is now', async () => {
  const { address, ada, ben } = await startPair();
  await callAs(address, ada, 'place', { place: { ...HERE, x: 1 } });
  await callAs(address, ada, 'place', { place: HERE });

  const told = await nextNamed(await openStream(address, ben), 'places');

  expect(told.data).toEqual({ places: { [ada.member]: HERE } });
});

test('a stream that was cut hears next time that a place went away', async () => {
  const { address, ada, ben } = await startPair();
  await callAs(address, ada, 'place', { place: HERE });
  const cut = await openStream(address, ben);
  await nextNamed(cut, 'places');
  cut.close();
  await callAs(address, ada, 'place', { place: null });

  const told = await nextNamed(await openStream(address, ben), 'places');

  expect(told.data).toEqual({ places: { [ada.member]: null } });
});

test('a room sends its places at most every 100 ms, always with the newest', async () => {
  const { address, ada, ben } = await startPair();
  const stream = await openStream(address, ben);
  const start = performance.now();
  for (let x = 0; x <= 60; x += 1) await callAs(address, ada, 'place', { place: { ...HERE, x } });

  let eventCount = 0;
  let last: unknown;
  while (JSON.stringify(last) !== JSON.stringify({ [ada.member]: { ...HERE, x: 60 } })) {
    last = (await nextNamed(stream, 'places')).data.places;
    eventCount += 1;
  }

  // The first goes out at once, and a timer may fire a little early.
  expect(eventCount).toBeLessThanOrEqual(2 + (performance.now() - start) / 95);
  expect(eventCount).toBeLessThan(61);
});

test('a member who leaves, or hides their page, has no place', async () => {
  const { address, ada, ben } = await startPair();
  const stream = await openStream(address, ben);
  await nextNamed(stream, 'places');
  await callAs(address, ada, 'place', { place: HERE });
  await nextNamed(stream, 'places');
  await callAs(address, ada, 'place', { place: null });
  expect((await nextNamed(stream, 'places')).data).toEqual({ places: { [ada.member]: null } });
  await callAs(address, ada, 'place', { place: HERE });
  await nextNamed(stream, 'places');

  await callAs(address, ada, 'leave');

  expect((await nextNamed(stream, 'places')).data).toEqual({ places: { [ada.member]: null } });
});

test.each([
  ['"here"'],
  ['{"x":1e999,"y":0,"blocks":[]}'],
  ['{"x":"1","y":0,"blocks":[]}'],
  ['{"x":1,"y":0}'],
  ['{"x":1,"y":0,"blocks":[7]}'],
  [`{"x":1,"y":0,"blocks":["a"${',"a"'.repeat(20)}]}`],
  [`{"x":1,"y":0,"blocks":["${'a'.repeat(65)}"]}`],
])('the place %s is refused', async (text) => {
  const { address, ada } = await startPair();
  // Sent as text, since JSON.stringify can not write 1e999.
  const body = `{"member":"${ada.member}","key":"${ada.key}","place":${text}}`;

  expect((await post(`${address}/${ada.room}/place`, body)).status).toBe(400);
});

test('a slow reader skips the places it missed, and gets the newest once it has caught up', async () => {
  const { address, ada, ben } = await startPair();
  const url = new URL(eventsUrl(address, ben, 0));
  const socket = connect(Number(url.port), url.hostname);
  socket.on('error', () => undefined);
  socket.write(`GET ${url.pathname}${url.search} HTTP/1.1\r\nHost: x\r\n\r\n`);
  await new Promise((resolve) => socket.once('data', resolve));
  socket.pause();
  // More than the computer's own network buffers hold.
  const step = { text: 'z'.repeat(1_000_000) };
  const steps = Array.from({ length: 9 }, (_item, index) => ({ id: `${index}`, step }));
  await callAs(address, ada, 'steps', { after: 0, steps });
  for (let x = 0; x <= 20; x += 1) {
    await callAs(address, ada, 'place', { place: { ...HERE, x } });
    await new Promise((resolve) => setTimeout(resolve, 20));
  }

  let text = '';
  const hasPlaces = new Promise<void>((resolve) => {
    socket.on('data', (chunk) => {
      text += chunk.toString();
      if (text.includes('event: places')) resolve();
    });
  });
  socket.resume();
  await hasPlaces;
  await new Promise((resolve) => setTimeout(resolve, 200));

  expect(text.match(/event: places/g)).toHaveLength(1);
  expect(text).toContain('"x":20');
  socket.destroy();
});
