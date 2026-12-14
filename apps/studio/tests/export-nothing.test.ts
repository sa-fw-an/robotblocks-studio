import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { exportWith, startExportBase } from './export-base';

beforeEach(() => {
  // A computer's mouse, as the WAV exporter asks how long it may be.
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

// silent.json has one empty Start block, so it plays no sound at all.
test('a project that plays no sound makes no WAV file and says why', async () => {
  const { base, offlineRenders } = await startExportBase('silent.json');

  await expect(exportWith(base, 'export-wav.wav')).rejects.toThrow();

  expect(offlineRenders).toEqual([]);
  expect(base.notified).toEqual(['export-wav.nothingToSave']);
});

test('a project that plays no sound makes no MIDI file and says why', async () => {
  const { base } = await startExportBase('silent.json');

  await expect(exportWith(base, 'export-midi.midi')).rejects.toThrow();

  expect(base.notified).toEqual(['export-midi.nothingToSave']);
});
