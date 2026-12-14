import { expect, test } from 'vitest';
import { exportSheetMusic } from './sheet-music-base';

// The project plays 30 whole notes at 90 beats a minute: 80 seconds, longer than a cut at one minute.
const WHOLE_NOTES = 30;

test('the ABC file holds every whole note of an 80 second song', async () => {
  const text = await exportSheetMusic('eighty-seconds.json', 'export-abc.abc');

  expect(text.match(/C16/g)).toHaveLength(WHOLE_NOTES);
});

test('the LilyPond file holds every whole note of an 80 second song', async () => {
  const text = await exportSheetMusic('eighty-seconds.json', 'export-lilypond.lilypond');

  expect(text.match(/c'1/g)).toHaveLength(WHOLE_NOTES);
});

test('the MusicXML file holds every whole note of an 80 second song', async () => {
  const text = await exportSheetMusic('eighty-seconds.json', 'export-musicxml.musicxml');

  expect(text.match(/<note>/g)).toHaveLength(WHOLE_NOTES);
});
