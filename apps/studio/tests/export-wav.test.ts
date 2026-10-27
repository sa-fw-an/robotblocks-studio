import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { exportWith, startExportBase } from './export-base';
import { runLive } from './test-base';

// Export song lasts 6 quarter notes at 100 a minute: 3.6 s, plus the 1.5 s tail (07 §13.2).
const SONG_SECONDS = 5.1;
const SAMPLE_RATE = 44100;
const BYTES_PER_FRAME = 4;

beforeEach(() => {
  // A computer's mouse, so the 10-minute cap applies.
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

test('"WAV export sounds the same as live play (same bookings)"', async () => {
  const { base, liveBookings, offlineRenders } = await startExportBase('export-song.json');
  await runLive(base);

  await exportWith(base, 'export-wav.wav');

  expect(liveBookings.length).toBeGreaterThan(0);
  expect(offlineRenders.map((render) => render.bookings)).toEqual([liveBookings]);
});

test('the WAV file is as long as the song and its tail, with an exact header', async () => {
  const { base } = await startExportBase('export-song.json');

  const file = await exportWith(base, 'export-wav.wav');

  const view = new DataView(file.bytes.buffer);
  const text = (at: number) => new TextDecoder().decode(file.bytes.slice(at, at + 4));
  const dataBytes = Math.round(SONG_SECONDS * SAMPLE_RATE) * BYTES_PER_FRAME;
  expect([text(0), text(8), text(12), text(36)]).toEqual(['RIFF', 'WAVE', 'fmt ', 'data']);
  expect(view.getUint32(4, true)).toBe(36 + dataBytes);
  expect(view.getUint16(22, true)).toBe(2);
  expect(view.getUint32(24, true)).toBe(SAMPLE_RATE);
  expect(view.getUint16(34, true)).toBe(16);
  expect(view.getUint32(40, true)).toBe(dataBytes);
  expect(file.bytes.length).toBe(44 + dataBytes);
  expect(file.fileName).toBe('Export song.wav');
  expect(file.type).toBe('audio/wav');
});
