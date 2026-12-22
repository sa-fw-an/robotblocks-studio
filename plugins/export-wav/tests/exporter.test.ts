import type { Booking, HeadlessRender } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import { startWav } from './start-wav';

function noteAt(runTime: number, length = 1): Booking {
  const sound = { channel: '1/sound.piano', instrument: 'sound.piano', hz: 440, volume: 50 };
  return { name: 'sound.note', runTime, data: { ...sound, at: runTime, length } };
}

const NOTE = noteAt(0.5);
const DRAWING: Booking = { name: 'stage.drawing', runTime: 0, data: { kind: 'clear' } };

function renderOf(bookings: Booking[], endTime: number): HeadlessRender {
  return { bookings, messages: [], endReason: 'finished', endTime };
}

// The test's screen: a mouse (a computer) or a finger (a phone or tablet).
function useScreen(isTouch: boolean): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: isTouch && query === '(pointer: coarse)',
  }));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

test('the sound bookings of the render go to sound.render, with a 1.5 s tail, at 44,100 samples a second', async () => {
  useScreen(false);
  const { exportRender, offlineRenders } = await startWav();

  await exportRender(renderOf([DRAWING, NOTE], 2));

  expect(offlineRenders).toEqual([{ bookings: [NOTE], seconds: 3.5, sampleRate: 44100 }]);
});

// The first sample of the frame at this second of the song.
async function sampleAt(file: unknown, second: number): Promise<number> {
  if (!(file instanceof Blob)) throw new Error('The exporter made no file');
  const view = new DataView(await file.arrayBuffer());
  return view.getInt16(44 + second * 44100 * 4, true);
}

test.each([
  ['30 minutes on computers', false, 1800],
  ['10 minutes on phones and tablets', true, 600],
])('"WAV export longer than the cap": cut at %s', async (_name, isTouch, longest) => {
  useScreen(isTouch);
  const { exportRender } = await startWav();
  const maxTimes: (number | undefined)[] = [];

  const file = await exportRender(renderOf([NOTE], longest), { maxTimes });

  expect(maxTimes).toEqual([longest]);
  expect(file).toHaveProperty('size', 44 + longest * 44100 * 4);
});

test('a long song is made in pieces, each timed from its own start', async () => {
  useScreen(false);
  const { exportRender, offlineRenders } = await startWav();
  const quieter = { name: 'sound.masterVolume', runTime: 10, data: { volume: 20 } };

  await exportRender(renderOf([NOTE, quieter, noteAt(70)], 90));

  expect(offlineRenders.map((made) => made.seconds)).toEqual([28, 28]);
  expect(offlineRenders[1]?.bookings).toEqual([{ ...quieter, runTime: 0 }, noteAt(10)]);
});

test('a note that lasts past its piece rings on over the next one', async () => {
  useScreen(false);
  const { exportRender } = await startWav();

  const file = await exportRender(renderOf([noteAt(59, 5), noteAt(61)], 90));

  // The first note's piece sounds until the note ends and 8 seconds more: 72.
  expect(await sampleAt(file, 71)).toBe(2 * (await sampleAt(file, 73)));
});

test('a long song says how much is done, and a short one shows no bar', async () => {
  useScreen(false);
  const { exportRender } = await startWav();
  const long: number[] = [];
  const short: number[] = [];

  await exportRender(renderOf([NOTE], 38.5), { shares: long });
  await exportRender(renderOf([NOTE], 10), { shares: short });

  expect(long).toEqual([0, 0.5]);
  expect(short).toEqual([]);
});

test('Cancel stops before the next piece is made, and gives back no file', async () => {
  useScreen(false);
  const { exportRender, offlineRenders } = await startWav();
  const song = renderOf([NOTE, noteAt(70)], 120);

  const file = await exportRender(song, { signal: AbortSignal.abort() });

  expect(file).toBeUndefined();
  expect(offlineRenders).toHaveLength(1);
});
