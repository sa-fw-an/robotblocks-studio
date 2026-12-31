import { expect, test } from 'vitest';
import { exportSheetMusic, exportSheetMusicNoticed } from './sheet-music-base';

// The project plays 450 Hz twice, then 440 Hz, which is A4 exactly.
const ROUNDED = [
  { exporter: 'export-abc.abc', line: '% 450 Hz is written as A4, +38.9 cents away.' },
  { exporter: 'export-lilypond.lilypond', line: '% 450 Hz is written as A4, +38.9 cents away.' },
  {
    exporter: 'export-musicxml.musicxml',
    line: '<!-- 450 Hz is written as A4, +38.9 cents away. -->',
  },
];

test('each sheet music file lists each pitch between two keys once, with its cents', async () => {
  for (const { exporter, line } of ROUNDED) {
    const text = await exportSheetMusic('hertz-between-keys.json', exporter);

    const listed = text.split('\n').filter((each) => each.includes('Hz is written'));
    expect(listed, exporter).toEqual([line]);
  }
});

test('an export with pitches between two keys warns once, and one without them does not', async () => {
  const rounded = await exportSheetMusicNoticed('hertz-between-keys.json', 'export-abc.abc');
  const inTune = await exportSheetMusicNoticed('pickup.json', 'export-abc.abc');

  expect(rounded.notified).toHaveLength(1);
  expect(inTune.notified).toEqual([]);
});
