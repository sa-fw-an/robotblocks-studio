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

test('a project that plays no sound makes no MIDI file and says why, once', async () => {
  const { base } = await startExportBase('silent.json');

  expect(await exportOrNothing(base, 'export-midi.midi')).toBeUndefined();

  expect(base.notified).toEqual(['export-midi.nothingToSave']);
});

test.each(['export-musicxml.musicxml', 'export-abc.abc', 'export-lilypond.lilypond'])(
  'a project that plays no sound makes no %s file and says why, once',
  async (exporter) => {
    const plugin = exporter.split('.')[0] ?? '';
    const { base } = await startExportBase('silent.json', [plugin]);

    expect(await exportOrNothing(base, exporter)).toBeUndefined();

    expect(base.notified).toEqual(['score.nothingToSave']);
  },
);
