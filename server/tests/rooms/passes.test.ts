import { expect, test } from 'vitest';
import { callAs, makeClosedRoom, post, startRooms } from './room-server.ts';

const MOST_PASSES = 100;

test('a room with too many passes drops the oldest, but never of the host or someone here', async () => {
  const address = await startRooms({ TRUST_PROXY: 'yes' });
  const ada = await makeClosedRoom(address, { access: 'open' });
  const url = `${address}/${ada.room}/join`;
  const joinFrom = async (name: string, caller: string) => {
    const { body } = await post(url, { name }, caller);
    const me = { room: ada.room, member: String(body.member), key: String(body.key) };
    return { ...me, pass: body.pass };
  };
  const visit = async (name: string, caller: string) => {
    const visitor = await joinFrom(name, caller);
    await callAs(address, visitor, 'leave');
    return visitor.pass;
  };
  const ben = await joinFrom('Ben', '10.0.0.1');
  await callAs(address, ada, 'leave');
  const oldest = await visit('Cy', '10.0.0.1');
  const secondOldest = await visit('Dee', '10.0.0.1');
  // With the four passes above, one more than a room keeps. Each from its own address, past the limit on joins.
  for (let count = 0; count < MOST_PASSES - 3; count += 1) await visit('Eve', `10.0.1.${count}`);
  await callAs(address, ben, 'access', { access: 'password', password: 'blue drum' });

  const statusWith = async (pass: unknown) => (await post(url, { name: 'Back', pass })).status;
  expect(await statusWith(oldest)).toBe(403);
  expect(await statusWith(secondOldest)).toBe(200);
  expect(await statusWith(ada.pass)).toBe(200);
  expect(await statusWith(ben.pass)).toBe(200);
});
