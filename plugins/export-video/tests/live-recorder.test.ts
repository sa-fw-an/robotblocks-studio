// @vitest-environment happy-dom
import { afterEach, expect, test, vi } from 'vitest';
import { extensionOf, findVideoType, startRecorder } from '../live-recorder';
import { FakeStream, FakeTrack, fakeRecordingBrowser, recorded, recorders } from './fake-recording';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function oneTrackStream(): MediaStream {
  const stream: unknown = new FakeStream([new FakeTrack('video')]);
  // The stand-in has only the stream parts the recorder reads.
  return stream as MediaStream;
}

test('a browser that records WebM records WebM', () => {
  fakeRecordingBrowser();

  expect(findVideoType()).toBe('video/webm');
});

test('a browser that records only MP4, like Safari, records MP4', () => {
  vi.stubGlobal('MediaRecorder', { isTypeSupported: (type: string) => type === 'video/mp4' });

  expect(findVideoType()).toBe('video/mp4');
});

test('a browser with no MediaRecorder has no video type to record', () => {
  vi.stubGlobal('MediaRecorder', undefined);

  expect(findVideoType()).toBeUndefined();
});

test('a recorded video is saved with the ending of its type', () => {
  expect(extensionOf('video/webm;codecs=vp8,opus')).toBe('webm');
  expect(extensionOf('video/mp4')).toBe('mp4');
});

test('the recorder hands over what it has every 200 ms', () => {
  fakeRecordingBrowser();

  startRecorder(oneTrackStream(), 'video/webm');

  expect(recorders[0]?.pieceMilliseconds).toBe(200);
});

test('finishing gives back every piece as one video of the recorded type, empty pieces left out', async () => {
  fakeRecordingBrowser();
  recorded.pieces = [new Blob(['ab']), new Blob([]), new Blob(['cd'])];
  const recorder = startRecorder(oneTrackStream(), 'video/webm');

  const video = await recorder.finish();

  expect(video.type).toBe('video/webm');
  expect(await video.text()).toBe('abcd');
});
