import { expect, test } from 'vitest';
import { exportSheetMusic } from './sheet-music-base';

test('each drum of a MusicXML file plays on channel 10 as its General MIDI drum key', async () => {
  const text = await exportSheetMusic('drums-groove.json', 'export-musicxml.musicxml');

  // MusicXML counts keys from 1, so the kick drum's key 36 is written 37.
  expect(text).toContain(
    '<midi-instrument id="P1-I1"><midi-channel>10</midi-channel><midi-unpitched>37</midi-unpitched></midi-instrument>',
  );
});
