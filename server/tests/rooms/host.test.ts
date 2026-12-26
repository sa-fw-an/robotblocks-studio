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
  expect(back.body).toEqual({ error: 'pass-ended' });
});

test('the host can not remove themself, or someone who is not here', async () => {
  const address = await startRooms();
  const ada = await makeClosedRoom(address, OPEN);

  expect((await callAs(address, ada, 'remove', { who: ada.member })).status).toBe(400);
  expect((await callAs(address, ada, 'remove', { who: 'nobody' })).status).toBe(404);
});

test('a removed person can not come back with a pass from an earlier visit', async () => {
  const address = await startRooms();
  const ada = await makeClosedRoom(address, OPEN);
  const url = `${address}/${ada.room}/join`;
  const first = await join(address, ada.room, 'Mal');
  await callAs(address, first.me, 'leave');
  const { me: second } = await join(address, ada.room, 'Mal');
  const { body: ben } = await join(address, ada.room);
  await callAs(address, ada, 'access', { access: 'ask' });

  await callAs(address, ada, 'remove', { who: second.member });

  const comeBack = await post(url, { name: 'Mal', pass: first.body.pass });
  expect(comeBack).toEqual({ status: 403, body: { error: 'pass-ended' } });
  expect((await post(url, { name: 'Ben', pass: ben.pass })).status).toBe(200);
  expect((await post(url, { name: 'Ada', pass: ada.pass })).status).toBe(200);
});

test('the host gets into a full room, and is host again', async () => {
  const address = await startRooms();
  const ada = await makeClosedRoom(address, OPEN);
  const url = `${address}/${ada.room}/join`;
  const { me: ben } = await join(address, ada.room);
  for (let count = 0; count < 8; count += 1) await join(address, ada.room, 'Mal');
  await callAs(address, ada, 'leave');
  await join(address, ada.room, 'Mal');
  await callAs(address, ben, 'access', { access: 'password', password: 'mine alone' });

  expect((await post(url, { name: 'Dee', password: 'mine alone' })).status).toBe(409);
  expect((await post(url, { name: 'Ada', pass: ada.pass })).status).toBe(200);
  expect(await callAs(address, ben, 'access', OPEN)).toEqual(NOT_HOST);
});

test('one host may change who can join only 30 times a minute', async () => {
  const address = await startRooms();
  const ada = await makeClosedRoom(address, OPEN);
  for (let count = 0; count < 30; count += 1) {
    expect((await callAs(address, ada, 'access', { access: 'ask' })).status).toBe(200);
  }

  const refused = await callAs(address, ada, 'access', { access: 'ask' });
  expect(refused).toEqual({ status: 429, body: { error: 'too-many' } });
});

test("refused calls from the host's own address do not stop the host", async () => {
  const address = await startRooms();
  const ada = await makeClosedRoom(address, OPEN);
  const { me: mal } = await join(address, ada.room, 'Mal');
  for (let count = 0; count < 100; count += 1) {
    await callAs(address, { ...ada, key: 'wrong' }, 'access', OPEN);
  }

  expect((await callAs(address, ada, 'access', { access: 'ask' })).status).toBe(200);
  expect((await callAs(address, ada, 'remove', { who: mal.member })).status).toBe(200);
});
