import { makeBaseStandIns } from '@rbs/kernel';
import type { Project, SharedProject } from '@rbs/plugin-api';
import { expect, test, vi } from 'vitest';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';
import type { ServerRequest } from '../../server-check/services';
import { makeRoom } from '../room-actions';
import { fetchFiles, sendFiles } from '../room-files';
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

test('someone who joins fetches only the files their browser lacks, and keeps them', async () => {
  const { assets } = makeBaseStandIns();
  const store = vi.fn(() => Promise.reject(new Error('full')));
  const read = ({ hash }: { hash: string }) =>
    Promise.resolve(hash === 'a' ? new Uint8Array(1) : undefined);
  const kernel = await startRooms(undefined, { assets: { ...assets, read, store } });
  const state = findRoomState(kernel.apiFor('rooms'));
  const asked: string[] = [];
  state.server.call = (path) => {
    asked.push(path);
    return Promise.resolve({ isOk: true, value: { data: btoa('hi') } });
  };

  await fetchFiles(state, { room: 'r', member: 'm', key: 'k', pass: 'p' }, files);

  expect(asked.map((path) => /assets\/(\w+)/.exec(path)?.[1])).toEqual(['big', 'c']);
  const bytes = new TextEncoder().encode('hi');
  expect(store).toHaveBeenCalledWith({ name: 'c', type: 'image/png', bytes });
});

const PROJECT: Project = { ...EMPTY_PROJECT, assets: files };

// Already over, so the room closes again once the files went.
const ENDED_SHARING: SharedProject = {
  seq: () => 0,
  waiting: () => [],
  receive: () => ({ dropped: 0 }),
  dropFirstWaiting: () => ({ dropped: 0 }),
  isOn: () => false,
  agreedText: () => '',
  stop: () => undefined,
};

test('a file lost to a broken connection is not called too big', async () => {
  const { assets, sharing } = makeBaseStandIns();
  const notify = vi.fn();
  const kernel = await startRooms(undefined, {
    assets: { ...assets, read: () => Promise.resolve(new Uint8Array(1)) },
    sharing: { ...sharing, start: () => ENDED_SHARING },
    program: { read: () => PROJECT, apply: vi.fn(), findSlotValues: () => [] },
    notify,
  });
  const state = findRoomState(kernel.apiFor('rooms'));
  const place = { room: 'r', member: 'm', key: 'k', pass: 'p' };
  state.server.call = (path) =>
    Promise.resolve(
      path.endsWith('/assets') ? { isOk: false, error: 'no-answer' } : { isOk: true, value: place },
    );

  await makeRoom(state, 'Ana');

  expect(notify).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ words: "The server isn't answering. Try again." }),
  );
});
