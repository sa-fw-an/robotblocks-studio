import { expect, test } from 'vitest';
import { exportSheetMusic } from './sheet-music-base';

// The project sets a meter of 2 beats of 3/8: a bar holds six eighths, so it is written 6/8.
const SIX_EIGHT = [
  { exporter: 'export-abc.abc', meter: '[M:6/8]' },
  { exporter: 'export-lilypond.lilypond', meter: '\\time 6/8' },
  { exporter: 'export-musicxml.musicxml', meter: '<beats>6</beats><beat-type>8</beat-type>' },
];

test('2 beats of 3/8 are written as 6/8 in each sheet music file', async () => {
  for (const { exporter, meter } of SIX_EIGHT) {
    expect(await exportSheetMusic('six-eight.json', exporter), exporter).toContain(meter);
  }
});
