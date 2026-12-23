import { makeBaseStandIns } from '@rbs/kernel';
import { expect, test } from 'vitest';
import type { ServerRequest } from '../../server-check/services';
import { sendFiles } from '../room-files';
import { findRoomState } from '../room-state';
import { startRooms } from './start-rooms';

const files = ['a', 'big', 'c'].map((hash) => ({
  id: hash,
  name: hash,
  type: 'image/png',
  size: 1,
  hash,
  file: hash,
}));

test('a file that is too big does not stop the files after it', async () => {
  const { assets } = makeBaseStandIns();
  const read = () => Promise.resolve(new Uint8Array(1));
  const kernel = await startRooms(undefined, { assets: { ...assets, read } });
  const state = findRoomState(kernel.apiFor('rooms'));
  const sent: unknown[] = [];
  state.server.call = (_path: string, { body }: ServerRequest) => {
    const { hash } = body as { hash: string };
    sent.push(hash);
    return Promise.resolve(
      hash === 'big' ? { isOk: false, error: 'too-big' } : { isOk: true, value: {} },
    );
  };
  const seat = { room: 'r', member: 'm', key: 'k', pass: 'p' };

  expect(await sendFiles(state, seat, files)).toBe('too-big');
  expect(sent).toEqual(['a', 'big', 'c']);
});
