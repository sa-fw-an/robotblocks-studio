import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { askForMicrophone, letGo, setAudioSession } from '../microphone';

// As in Safari: an audio session, and a microphone it refuses while the session only plays.
const safari = { audioSession: { type: 'auto' }, mediaDevices: { getUserMedia: vi.fn() } };

function makeStream(): MediaStream {
  // A fake stream: only its tracks are stopped.
  return { getTracks: () => [{ stop: () => undefined }] } as unknown as MediaStream;
}

beforeEach(() => {
  vi.stubGlobal('navigator', safari);
  safari.mediaDevices.getUserMedia.mockImplementation(() =>
    safari.audioSession.type === 'playback'
      ? Promise.reject(new DOMException('No', 'InvalidStateError'))
      : Promise.resolve(makeStream()),
  );
  setAudioSession();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

test('Safari gives the microphone after sound was turned on, and only plays again once it is let go', async () => {
  expect(safari.audioSession.type).toBe('playback');

  const stream = await askForMicrophone(true);
  expect(safari.audioSession.type).toBe('play-and-record');

  letGo(stream);
  expect(safari.audioSession.type).toBe('playback');
});

test('turning sound on while a microphone is open or asked for keeps it listening', async () => {
  const asking = askForMicrophone(true);
  setAudioSession();
  expect(safari.audioSession.type).toBe('play-and-record');

  const stream = await asking;
  setAudioSession();
  expect(safari.audioSession.type).toBe('play-and-record');
  letGo(stream);
});

test('with two microphones open, letting go of one, even twice, keeps the other listening', async () => {
  const first = await askForMicrophone(true);
  const second = await askForMicrophone(true);

  letGo(first);
  letGo(first);
  expect(safari.audioSession.type).toBe('play-and-record');

  letGo(second);
  expect(safari.audioSession.type).toBe('playback');
});

test('a refused microphone goes back to only playing, unless another one is open', async () => {
  const refuse = () => Promise.reject(new DOMException('No', 'NotAllowedError'));
  safari.mediaDevices.getUserMedia.mockImplementationOnce(refuse);
  await expect(askForMicrophone(true)).rejects.toThrow('No');
  expect(safari.audioSession.type).toBe('playback');

  const stream = await askForMicrophone(true);
  safari.mediaDevices.getUserMedia.mockImplementationOnce(refuse);
  await expect(askForMicrophone(true)).rejects.toThrow('No');
  expect(safari.audioSession.type).toBe('play-and-record');
  letGo(stream);
});

test('a browser with no audio session gives the microphone too, and one with no microphone refuses', async () => {
  const stream = makeStream();
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: () => Promise.resolve(stream) } });
  expect(await askForMicrophone(true)).toBe(stream);
  letGo(stream);

  vi.stubGlobal('navigator', {});
  await expect(askForMicrophone(true)).rejects.toThrow(TypeError);
});
