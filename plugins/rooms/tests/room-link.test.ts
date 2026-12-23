import { expect, test } from 'vitest';
import { readRoomLink } from '../room-link';

test('a room link names its room', () => {
  expect(readRoomLink('?room=k3vQ9_-aB2xYz01W')).toBe('k3vQ9_-aB2xYz01W');
});

test.each(['', '?room=', '?room=short', '?room=../../health-and-more', '?id=k3vQ9_-aB2xYz01W'])(
  'an address without a room code asks for nothing: %s',
  (search) => {
    expect(readRoomLink(search)).toBeUndefined();
  },
);
