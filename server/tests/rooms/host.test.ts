import { expect, test } from 'vitest';
import {
  askToJoin,
  callAs,
  doorUrl,
  join,
  makeClosedRoom,
  nextNamed,
  openEvents,
  openStream,
  post,
  sendSteps,
  startRooms,
} from './room-server.ts';

const OPEN = { access: 'open' };
const NOT_HOST = { status: 403, body: { error: 'not-host' } };

test('only the host may answer, change who can join, or remove', async () => {
  const address = await startRooms();
  const ada = await makeClosedRoom(address, OPEN);
  const { me: ben } = await join(address, ada.room);

  for (const route of ['answer', 'access', 'remove']) {
    expect(await callAs(address, ben, route, { ...OPEN, who: ada.member })).toEqual(NOT_HOST);
  }
});

test('when the host leaves, the member here longest is host until the real one is back', async () => {
  const address = await startRooms();
  const ada = await makeClosedRoom(address, { access: 'open' });
  const { me: ben } = await join(address, ada.room);
  await join(address, ada.room, 'Cy');
  await callAs(address, ada, 'access', { access: 'ask' });
  const { waiting } = await askToJoin(address, ada.room, 'Dee');
  const benStream = await openStream(address, ben);

  await callAs(address, ada, 'leave');
  expect((await nextNamed(benStream, 'asking')).data.waiting).toEqual([{ waiting, name: 'Dee' }]);
  expect((await callAs(address, ben, 'access', { access: 'ask' })).status).toBe(200);
  await post(`${address}/${ada.room}/join`, { name: 'Ada', pass: ada.pass });

  expect(await callAs(address, ben, 'answer', { waiting, isLetIn: true })).toEqual(NOT_HOST);
});

test('only the host is told who asks', async () => {
  const address = await startRooms();
  const ada = await makeClosedRoom(address, OPEN);
  const { me: ben } = await join(address, ada.room);
  await callAs(address, ada, 'access', { access: 'ask' });
  const benStream = await openStream(address, ben);
  expect((await benStream.next())?.data.access).toBe('ask');
  await nextNamed(benStream, 'places');

  await askToJoin(address, ada.room, 'Dee');
  await sendSteps(address, ada, 0, ['a']);

  expect((await benStream.next())?.name).toBe('step');
});

test('opening the room lets in everyone who waits', async () => {
  const address = await startRooms();
  const ada = await makeClosedRoom(address, { access: 'ask' });
  const doors = [];
  for (const name of ['Ben', 'Cy']) {
    doors.push(
      await openEvents(doorUrl(address, ada.room, await askToJoin(address, ada.room, name))),
    );
  }

  await callAs(address, ada, 'access', OPEN);

  for (const door of doors) expect((await door.next())?.name).toBe('let-in');
});

test('a removed person is out on every tab, and their pass is worth nothing', async () => {
  const address = await startRooms();
  const ada = await makeClosedRoom(address, OPEN);
  const { me: ben, body } = await join(address, ada.room);
  const stream = await openStream(address, ben);
  const joinUrl = `${address}/${ada.room}/join`;
  const second = (await post(joinUrl, { name: 'Ben', pass: body.pass })).body;
  const secondTab = { ...ben, member: String(second.member), key: String(second.key) };
  await callAs(address, ada, 'access', { access: 'password', password: 'blue drum' });

  expect((await callAs(address, ada, 'remove', { who: ben.member })).status).toBe(200);

  expect((await nextNamed(stream, 'removed')).data).toEqual({});
  expect(await stream.next()).toBeUndefined();
  expect((await sendSteps(address, ben, 0, [])).status).toBe(403);
  expect((await sendSteps(address, secondTab, 0, [])).status).toBe(403);
  const back = await post(joinUrl, { name: 'Ben', pass: body.pass });
  expect(back.body).toEqual({ error: 'password-needed' });
});

test('the host can not remove themself, or someone who is not here', async () => {
  const address = await startRooms();
  const ada = await makeClosedRoom(address, OPEN);

  expect((await callAs(address, ada, 'remove', { who: ada.member })).status).toBe(400);
  expect((await callAs(address, ada, 'remove', { who: 'nobody' })).status).toBe(404);
});

test('one address may change who can join only 30 times a minute', async () => {
  const address = await startRooms({ TRUST_PROXY: 'yes' });
  const ada = await makeClosedRoom(address, OPEN);
  const change = { member: ada.member, key: ada.key, access: 'ask' };
  const url = `${address}/${ada.room}/access`;
  for (let count = 0; count < 30; count += 1) expect((await post(url, change)).status).toBe(200);

  expect(await post(url, change)).toEqual({ status: 429, body: { error: 'too-many' } });
  expect((await post(url, change, '10.0.0.2')).status).toBe(200);
});
