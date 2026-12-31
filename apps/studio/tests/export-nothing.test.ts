import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { exportOrNothing, startExportBase } from './export-base';

beforeEach(() => {
  // A computer's mouse, as the WAV exporter asks how long it may be.
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

// silent.json has one empty Start block, so it plays no sound at all.
test('a project that plays no sound makes no WAV file and says why, once', async () => {
  const { base, offlineRenders } = await startExportBase('silent.json');

  expect(await exportOrNothing(base, 'export-wav.wav')).toBeUndefined();

  expect(offlineRenders).toEqual([]);
  expect(base.notified).toEqual(['export-wav.nothingToSave']);
});

test('a project that plays no sound makes no MIDI or sheet music file, and says why, once', async () => {
  for (const [exporter, notified] of [
    ['export-midi.midi', 'export-midi.nothingToSave'],
    ['export-abc.abc', 'score.nothingToSave'],
    ['export-lilypond.lilypond', 'score.nothingToSave'],
    ['export-musicxml.musicxml', 'score.nothingToSave'],
  ] as const) {
    const { base } = await startExportBase('silent.json', [exporter.replace(/\..*/, '')]);

    expect(await exportOrNothing(base, exporter), exporter).toBeUndefined();
    expect(base.notified, exporter).toEqual([notified]);
  }
});
