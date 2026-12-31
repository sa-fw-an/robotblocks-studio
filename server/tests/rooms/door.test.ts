import { expect, test, vi } from 'vitest';
import {
  askToJoin,
  callAs,
  doorUrl,
  get,
  makeClosedRoom,
  nextNamed,
  openEvents,
  openStream,
  post,
  startRooms,
  stopClock,
} from './room-server.ts';

const SECOND_MS = 1000;
const ASK = { access: 'ask' };

async function startAskRoom() {
  const address = await startRooms({ TRUST_PROXY: 'yes' });
  const ada = await makeClosedRoom(address, ASK);
  return { address, ada };
}

test('the host sees who asks, and lets them in with a pass', async () => {
  const { address, ada } = await startAskRoom();
  const adaStream = await openStream(address, ada);
  await nextNamed(adaStream, 'asking');

  const ben = await askToJoin(address, ada.room);
  expect(ben.status).toBe(202);
  const door = await openEvents(doorUrl(address, ada.room, ben));
  const asking = await nextNamed(adaStream, 'asking');
  expect(asking.data).toEqual({ waiting: [{ waiting: ben.waiting, name: 'Ben' }] });
  await callAs(address, ada, 'answer', { waiting: ben.waiting, isLetIn: true });

  const letIn = await door.next();
  expect(letIn?.name).toBe('let-in');
  expect(await door.next()).toBeUndefined();
  expect((await nextNamed(adaStream, 'asking')).data).toEqual({ waiting: [] });
  const joined = await post(`${address}/${ada.room}/join`, { name: 'Ben', pass: letIn?.data.pass });
  expect(joined.status).toBe(200);
});

test('someone turned away hears it, and can not be answered again', async () => {
  const { address, ada } = await startAskRoom();
  const ben = await askToJoin(address, ada.room);
  const door = await openEvents(doorUrl(address, ada.room, ben));
  const answer = { waiting: ben.waiting, isLetIn: false };

  expect((await callAs(address, ada, 'answer', answer)).status).toBe(200);

  expect(await door.next()).toEqual({ name: 'turned-away', data: {} });
  expect((await callAs(address, ada, 'answer', { ...answer, isLetIn: true })).status).toBe(404);
});

test('an answer given while the stream was closed is told when it opens again', async () => {
  const { address, ada } = await startAskRoom();
  const ben = await askToJoin(address, ada.room);
  await callAs(address, ada, 'answer', { waiting: ben.waiting, isLetIn: true });

  expect((await (await openEvents(doorUrl(address, ada.room, ben))).next())?.name).toBe('let-in');
});

test('someone who opens their stream again while they wait hears the answer there', async () => {
  const { address, ada } = await startAskRoom();
  const ben = await askToJoin(address, ada.room);
  await openEvents(doorUrl(address, ada.room, ben));
  const newer = await openEvents(doorUrl(address, ada.room, ben));

  await callAs(address, ada, 'answer', { waiting: ben.waiting, isLetIn: true });

  expect((await newer.next())?.name).toBe('let-in');
});

test('someone who stops waiting is gone from the list the host sees at once', async () => {
  const { address, ada } = await startAskRoom();
  const adaStream = await openStream(address, ada);
  await nextNamed(adaStream, 'asking');
  const { waiting, key } = await askToJoin(address, ada.room);
  await nextNamed(adaStream, 'asking');

  const url = `${address}/${ada.room}/stop-waiting`;
  expect((await post(url, { waiting, key: 'wrong' })).status).toBe(403);
  expect((await post(url, { waiting, key })).status).toBe(200);

  expect((await nextNamed(adaStream, 'asking')).data).toEqual({ waiting: [] });
});

test('only the key of the one who waits opens their stream', async () => {
  const { address, ada } = await startAskRoom();
  const ben = await askToJoin(address, ada.room);
  const eve = await askToJoin(address, ada.room, 'Eve');

  const answer = await get(doorUrl(address, ada.room, { ...ben, key: eve.key }));

  expect(answer).toEqual({ status: 403, body: { error: 'forbidden' } });
});

test('the eleventh person to wait finds the door full', async () => {
  const { address, ada } = await startAskRoom();
  for (let count = 0; count < 10; count += 1) await askToJoin(address, ada.room);

  const next = await askToJoin(address, ada.room, 'Eve', '10.0.0.2');

  expect([next.status, next.body]).toEqual([409, { error: 'door-full' }]);
});

test('one address may ask only ten times a minute, however often it is turned away', async () => {
  const { address, ada } = await startAskRoom();
  for (let count = 0; count < 10; count += 1) {
    const { waiting } = await askToJoin(address, ada.room);
    await callAs(address, ada, 'answer', { waiting, isLetIn: false });
  }

  expect((await askToJoin(address, ada.room)).status).toBe(429);
  expect((await askToJoin(address, ada.room, 'Cy', '10.0.0.2')).status).toBe(202);
});

test('someone with no stream for 30 seconds no longer waits, and one with a stream does', async () => {
  stopClock();
  const { address, ada } = await startAskRoom();
  const adaStream = await openStream(address, ada);
  const gone = await askToJoin(address, ada.room, 'Gone');
  const ben = await askToJoin(address, ada.room);
  await openEvents(doorUrl(address, ada.room, ben));

  vi.advanceTimersByTime(30 * SECOND_MS);

  const waiting = [{ waiting: ben.waiting, name: 'Ben' }];
  await vi.waitFor(async () => {
    expect((await nextNamed(adaStream, 'asking')).data).toEqual({ waiting });
  });
  expect((await get(doorUrl(address, ada.room, gone))).status).toBe(403);
});

test('after ten minutes nobody waits any more', async () => {
  stopClock();
  const { address, ada } = await startAskRoom();
  await openStream(address, ada);
  const ben = await askToJoin(address, ada.room);
  const door = await openEvents(doorUrl(address, ada.room, ben));

  vi.advanceTimersByTime(600 * SECOND_MS);

  expect((await nextNamed(door, 'ended')).data).toEqual({});
  expect(
    (await callAs(address, ada, 'answer', { waiting: ben.waiting, isLetIn: true })).status,
  ).toBe(404);
});

test('when the room ends, those who wait are told', async () => {
  stopClock();
  const { address, ada } = await startAskRoom();
  await callAs(address, ada, 'leave');
  vi.advanceTimersByTime(300 * SECOND_MS);
  const ben = await askToJoin(address, ada.room);
  const door = await openEvents(doorUrl(address, ada.room, ben));

  vi.advanceTimersByTime(300 * SECOND_MS);

  expect((await nextNamed(door, 'ended')).data).toEqual({});
  expect((await askToJoin(address, ada.room)).status).toBe(404);
});
