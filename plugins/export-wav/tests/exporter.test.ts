import type { Booking, HeadlessRender } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import { writeWav } from '../wav-file';
import { ONE_SILENT_FRAME, startWav } from './start-wav';

const NOTE: Booking = {
  name: 'sound.note',
  runTime: 0.5,
  data: {
    channel: '1/sound.piano',
    instrument: 'sound.piano',
    hz: 440,
    at: 0.5,
    length: 1,
    volume: 50,
  },
};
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

test('"WAV export longer than the cap": cut at 10 minutes on computers', async () => {
  useScreen(false);
  const { exportRender, offlineRenders } = await startWav();
  const maxTimes: (number | undefined)[] = [];

  await exportRender(renderOf([NOTE], 600), maxTimes);

  expect(maxTimes).toEqual([600]);
  expect(offlineRenders[0]?.seconds).toBe(600);
});

test('"WAV export longer than the cap": cut at 3 minutes on phones and tablets', async () => {
  useScreen(true);
  const { exportRender, offlineRenders } = await startWav();
  const maxTimes: (number | undefined)[] = [];

  await exportRender(renderOf([NOTE], 180), maxTimes);

  expect(maxTimes).toEqual([180]);
  expect(offlineRenders[0]?.seconds).toBe(180);
});

test('the exporter gives back the WAV file of the sound that sound.render made', async () => {
  useScreen(false);
  const { exportRender } = await startWav();

  const file = await exportRender(renderOf([NOTE], 2));

  expect(file).toEqual(writeWav(ONE_SILENT_FRAME));
});
