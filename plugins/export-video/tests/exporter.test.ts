import type { Booking, HeadlessRender } from '@rbs/plugin-api';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { encoders, FINISHED_FILE, resetFake, written } from './fake-mediabunny';
import { startVideo } from './start-video';

vi.mock('mediabunny', () => import('./fake-mediabunny'));

const LINE: Booking = { name: 'stage.drawing', runTime: 0.5, data: { kind: 'clear' } };
const NOTE: Booking = { name: 'sound.note', runTime: 0.5, data: { hz: 440 } };

function renderOf(bookings: Booking[], endTime: number): HeadlessRender {
  return { bookings, messages: [], endReason: 'finished', endTime };
}

// The test's screen: a mouse (a computer) or a finger (a phone or tablet).
function useScreen(isTouch: boolean): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: isTouch && query === '(pointer: coarse)',
  }));
}

// A stand-in for the browser's OffscreenCanvas: the stage stand-in never paints on it.
class FakeCanvas {
  getContext() {
    return {};
  }
}

beforeEach(() => {
  resetFake();
  useScreen(false);
  vi.stubGlobal('OffscreenCanvas', FakeCanvas);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

test('each frame is painted at its run time, then added, 1/30 s apart', async () => {
  const { exportRender } = await startVideo(false, written.log);

  await exportRender(renderOf([LINE], 0.5));

  expect(written.log.slice(0, 4)).toEqual([
    'paint 0',
    'frame 0',
    `paint ${1 / 30}`,
    `frame ${1 / 30}`,
  ]);
  expect(written.frameLengths[0]).toBe(1 / 30);
});

test('the video lasts until the render ends, plus 1.5 s: 30 frames a second', async () => {
  const { exportRender } = await startVideo(false, written.log);

  await exportRender(renderOf([LINE], 0.5));

  expect(written.frameLengths).toHaveLength(60);
});

test('the film gets every booking of the render, on a 960 by 720 canvas', async () => {
  const { exportRender, filmings } = await startVideo(true);

  await exportRender(renderOf([LINE, NOTE], 0.5));

  expect(filmings).toEqual([{ bookings: [LINE, NOTE], width: 960, height: 720 }]);
});

test('a video longer than the cap is cut at 10 minutes on computers', async () => {
  const { exportRender, maxTimes, offlineRenders } = await startVideo(true);

  await exportRender(renderOf([NOTE], 600));

  expect(maxTimes).toEqual([600]);
  expect(offlineRenders[0]?.seconds).toBe(600);
  expect(written.frameLengths).toHaveLength(600 * 30);
});

test('a video longer than the cap is cut at 3 minutes on phones and tablets', async () => {
  useScreen(true);
  const { exportRender, maxTimes } = await startVideo(false);

  await exportRender(renderOf([LINE], 180));

  expect(maxTimes).toEqual([180]);
  expect(written.frameLengths).toHaveLength(180 * 30);
});

test('a browser with no H.264 encoder fails with kind words, before rendering', async () => {
  encoders.canEncodeVideo = false;
  const { exportRender, announced, maxTimes } = await startVideo(true);

  await expect(exportRender(renderOf([LINE], 1))).rejects.toThrow(
    'This browser cannot encode H.264 video',
  );

  expect(announced).toEqual(['export-video.cannotEncode']);
  expect(maxTimes).toEqual([]);
});

test('without the sound plugin the video is silent', async () => {
  const { exportRender } = await startVideo(false);

  await exportRender(renderOf([LINE, NOTE], 1));

  expect(written.tracks).toEqual(['video']);
  expect(written.sounds).toEqual([]);
});

test('the sound plugin plays the render offline, and its sound becomes the AAC track', async () => {
  const { exportRender, offlineRenders } = await startVideo(true);

  await exportRender(renderOf([LINE, NOTE], 1));

  expect(offlineRenders).toEqual([{ bookings: [LINE, NOTE], seconds: 2.5, sampleRate: 44100 }]);
  expect(written.tracks).toEqual(['video', 'sound']);
  expect(written.sounds[0]).toMatchObject({
    format: 'f32-planar',
    numberOfChannels: 2,
    sampleRate: 4,
  });
});

test('the sound goes in as one-second pieces, left then right, that together hold the whole sound', async () => {
  const { exportRender } = await startVideo(true);

  await exportRender(renderOf([NOTE], 1));

  expect(written.sounds).toMatchObject([
    { timestamp: 0, data: new Float32Array([1, 2, 3, 4, 11, 12, 13, 14]) },
    { timestamp: 1, data: new Float32Array([5, 6, 7, 8, 15, 16, 17, 18]) },
    { timestamp: 2, data: new Float32Array([9, 10, 19, 20]) },
  ]);
});

test('each second of sound goes in just before the frames of that second', async () => {
  const { exportRender } = await startVideo(true, written.log);

  await exportRender(renderOf([NOTE], 1));

  const soundAndFirstFrames = written.log.filter(
    (entry) => entry.startsWith('sound') || ['frame 0', 'frame 1', 'frame 2'].includes(entry),
  );
  expect(soundAndFirstFrames).toEqual([
    'sound 0',
    'frame 0',
    'sound 1',
    'frame 1',
    'sound 2',
    'frame 2',
  ]);
});

test('sound that runs past the last frame still goes in whole, and each piece is let go once it is in', async () => {
  const { exportRender } = await startVideo(true, written.log);

  // A 1.9 s video: its last frame is at 1.87 s, but the stand-in sound lasts 2.5 s.
  await exportRender(renderOf([NOTE], 0.4));

  expect(written.sounds.map((piece) => piece.timestamp)).toEqual([0, 1, 2]);
  expect(written.log.slice(-2)).toEqual(['sound 2', 'close 2']);
});

test('the MP4 is written with its index at the end, so the video is not held twice', async () => {
  const { exportRender } = await startVideo(false);

  await exportRender(renderOf([LINE], 1));

  expect(written.fastStart).toBe(false);
});

test('a browser that can make pictures but not AAC sound makes a silent video', async () => {
  encoders.canEncodeSound = false;
  const { exportRender, offlineRenders } = await startVideo(true);

  await exportRender(renderOf([LINE, NOTE], 1));

  expect(offlineRenders).toEqual([]);
  expect(written.tracks).toEqual(['video']);
});

test('the exporter gives back the finished MP4 file', async () => {
  const { exportRender } = await startVideo(false);

  const file = await exportRender(renderOf([LINE], 1));

  expect(file).toEqual(FINISHED_FILE);
});

test('the export says how much is done, once for each second of video', async () => {
  const { exportRender, progress } = await startVideo(false);

  await exportRender(renderOf([LINE], 2.5));

  expect(progress).toEqual([0, 0.25, 0.5, 0.75]);
});

test('Cancel stops the export: no more frames, and no file', async () => {
  const { exportRender } = await startVideo(false);

  const file = await exportRender(renderOf([LINE], 2.5), AbortSignal.abort());

  expect(file).toBeUndefined();
  expect(written.isCancelled).toBe(true);
  expect(written.frameLengths).toHaveLength(0);
});
