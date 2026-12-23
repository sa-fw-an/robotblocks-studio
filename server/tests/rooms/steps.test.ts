import { expect, test } from 'vitest';
import {
  callAs,
  join,
  makeRoom,
  nextNamed,
  openStream,
  sendSteps,
  startRooms,
} from './room-server.ts';

const MEGABYTE = 1024 * 1024;

test('steps get the next numbers and reach everyone in order, the sender too', async () => {
  const address = await startRooms();
  const ada = await makeRoom(address);
  const { me: ben } = await join(address, ada.room);
  const streams = [await openStream(address, ada), await openStream(address, ben)];

  expect(await sendSteps(address, ada, 0, ['a', 'b'])).toEqual({ status: 200, body: { seq: 2 } });

  for (const stream of streams) {
    const first = await nextNamed(stream, 'step');
    const second = await nextNamed(stream, 'step');
    expect(first.data).toEqual({ seq: 1, from: ada.member, id: 'a', step: { do: 'a' } });
    expect(second.data).toEqual({ seq: 2, from: ada.member, id: 'b', step: { do: 'b' } });
  }
});

test('steps made before the newest one are refused as behind, and none is numbered', async () => {
  const address = await startRooms();
  const ada = await makeRoom(address);
  const { me: ben } = await join(address, ada.room);
  await sendSteps(address, ada, 0, ['a']);

  expect(await sendSteps(address, ben, 0, ['b'])).toEqual({
    status: 409,
    body: { error: 'behind' },
  });
  expect((await sendSteps(address, ben, 1, ['b'])).body).toEqual({ seq: 2 });
});

test('steps made after a number the room has not reached are refused', async () => {
  const address = await startRooms();
  const ada = await makeRoom(address);

  expect((await sendSteps(address, ada, 1, ['a'])).status).toBe(400);
});

test('a retry gets the number its last step has, even when the room has moved on', async () => {
  const address = await startRooms();
  const ada = await makeRoom(address);
  const { me: ben } = await join(address, ada.room);
  await sendSteps(address, ada, 0, ['a', 'b']);
  await sendSteps(address, ben, 2, ['c']);

  expect(await sendSteps(address, ada, 0, ['a', 'b'])).toEqual({ status: 200, body: { seq: 2 } });
  expect((await sendSteps(address, ben, 3, ['d'])).body).toEqual({ seq: 4 });
});

test('an empty list of steps changes nothing and says how far the room is', async () => {
  const address = await startRooms();
  const ada = await makeRoom(address);
  await sendSteps(address, ada, 0, ['a', 'b']);

  for (const after of [0, 1, 2, 2]) {
    expect(await sendSteps(address, ada, after, [])).toEqual({ status: 200, body: { seq: 2 } });
  }
  expect((await sendSteps(address, ada, 3, [])).status).toBe(400);
});

test('two members may use the same step id', async () => {
  const address = await startRooms();
  const ada = await makeRoom(address);
  const { me: ben } = await join(address, ada.room);
  await sendSteps(address, ada, 0, ['a']);

  expect((await sendSteps(address, ben, 1, ['a'])).body).toEqual({ seq: 2 });
});

test('a numbered step mixed with new ones never gets a second number', async () => {
  const address = await startRooms();
  const ada = await makeRoom(address);
  await sendSteps(address, ada, 0, ['a']);

  expect((await sendSteps(address, ada, 1, ['a', 'b'])).status).toBe(400);
  expect((await sendSteps(address, ada, 1, ['b'])).body).toEqual({ seq: 2 });
});

test('a stream that opens while others send gets every step once, in order', async () => {
  const address = await startRooms();
  const ada = await makeRoom(address);
  await sendSteps(address, ada, 0, ['first', 'second']);
  const sending = (async () => {
    for (let seq = 2; seq < 60; seq += 1) await sendSteps(address, ada, seq, [`step ${seq}`]);
  })();

  const streams = await Promise.all(
    Array.from({ length: 8 }, async () =>
      openStream(address, (await join(address, ada.room)).me, 1),
    ),
  );
  await sending;

  for (const stream of streams) {
    for (let seq = 2; seq <= 60; seq += 1) {
      expect((await nextNamed(stream, 'step')).data.seq).toBe(seq);
    }
  }
});

test.each([
  ['a step that is not an object', [{ id: 'a', step: 'text' }]],
  ['a step with no id', [{ step: {} }]],
  ['an id that is too long', [{ id: 'x'.repeat(101), step: {} }]],
  [
    'two steps with one id',
    [
      { id: 'a', step: {} },
      { id: 'a', step: {} },
    ],
  ],
  ['steps that are not a list', 'text'],
])('%s is a bad request', async (_name, steps) => {
  const address = await startRooms();
  const ada = await makeRoom(address);

  const answer = await callAs(address, ada, 'steps', { after: 0, steps });

  expect(answer).toEqual({ status: 400, body: { error: 'bad-request' } });
});

test('a step nested thousands of levels deep is a bad request', async () => {
  const address = await startRooms();
  const ada = await makeRoom(address);
  // As text: JSON.stringify itself would run out of stack on it.
  const step = `${'['.repeat(100_000)}${']'.repeat(100_000)}`;
  const { member, key } = ada;
  const start = JSON.stringify({ member, key, after: 0 }).slice(0, -1);

  const response = await fetch(`${address}/${ada.room}/steps`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: `${start},"steps":[{"id":"a","step":${step}}]}`,
  });

  expect(response.status).toBe(400);
});

test('a step may be 1 MB, and one over it is too big', async () => {
  const address = await startRooms();
  const ada = await makeRoom(address);
  const stepOf = (bytes: number) => ({ text: 'x'.repeat(bytes - '{"text":""}'.length) });

  const over = [{ id: 'a', step: stepOf(MEGABYTE + 1) }];
  expect(await callAs(address, ada, 'steps', { after: 0, steps: over })).toEqual({
    status: 413,
    body: { error: 'too-big' },
  });
  const just = [{ id: 'a', step: stepOf(MEGABYTE) }];
  expect((await callAs(address, ada, 'steps', { after: 0, steps: just })).status).toBe(200);
});

test('a call may bring 50 steps, not 51', async () => {
  const address = await startRooms();
  const ada = await makeRoom(address);
  const ids = Array.from({ length: 51 }, (_item, index) => `step ${index}`);

  expect((await sendSteps(address, ada, 0, ids)).status).toBe(413);
  expect((await sendSteps(address, ada, 0, ids.slice(1))).body).toEqual({ seq: 50 });
});

test('one member may send only so many calls at once, and the others may go on', async () => {
  const address = await startRooms();
  const ada = await makeRoom(address);
  const { me: ben } = await join(address, ada.room);
  for (let count = 0; count < 300; count += 1) await sendSteps(address, ada, 0, []);

  expect(await sendSteps(address, ada, 0, ['a'])).toEqual({
    status: 429,
    body: { error: 'too-many' },
  });
  expect((await sendSteps(address, ben, 0, ['b'])).status).toBe(200);
});
