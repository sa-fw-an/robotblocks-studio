import { beforeEach, expect, test, vi } from 'vitest';
import { soundOutputService } from '../tone-capture';

const happened: string[] = [];
const streamEnd = {
  stream: { getTracks: () => [{ stop: () => happened.push('track stopped') }] },
};

vi.mock('tone', () => ({
  getContext: () => ({ createMediaStreamDestination: () => streamEnd }),
  getDestination: () => ({
    connect: (node: unknown) => happened.push(node === streamEnd ? 'connect' : 'connect elsewhere'),
    disconnect: (node: unknown) =>
      happened.push(node === streamEnd ? 'disconnect' : 'disconnect elsewhere'),
  }),
}));

beforeEach(() => {
  happened.length = 0;
});

test('capturing sends the speakers sound into a new stream', () => {
  const captured = soundOutputService.captureStream();

  expect(happened).toEqual(['connect']);
  expect(captured.stream).toBe(streamEnd.stream);
});

test('releasing stops sending the sound and stops the stream tracks', () => {
  const captured = soundOutputService.captureStream();

  captured.release();

  expect(happened).toEqual(['connect', 'disconnect', 'track stopped']);
});
