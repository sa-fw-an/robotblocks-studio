import { expect, test } from 'vitest';
import { exportSheetMusic } from './sheet-music-base';

// The project plays do 2 four times in one thread and do 6 four times in another.
test('a part in octave 2 is on a bass clef an octave down, and one in octave 6 on a treble clef an octave up, in LilyPond', async () => {
  const text = await exportSheetMusic('low-and-high.json', 'export-lilypond.lilypond');

  expect(text).toContain('\\clef "bass_8"');
  expect(text).toContain('\\clef "treble^8"');
});

test('octave clefs carry a clef octave change in MusicXML, with the notes at their sounding pitch', async () => {
  const text = await exportSheetMusic('low-and-high.json', 'export-musicxml.musicxml');

  expect(text).toContain(
    '<clef><sign>F</sign><line>4</line><clef-octave-change>-1</clef-octave-change></clef>',
  );
  expect(text).toContain(
    '<clef><sign>G</sign><line>2</line><clef-octave-change>1</clef-octave-change></clef>',
  );
  expect(text).toContain('<step>C</step><octave>2</octave>');
});

// ABC players sound each note under bass-8 an octave lower than written, so do 2 is written C, (octave 3).
test('octave clefs in ABC write each note an octave from where it sounds', async () => {
  const text = await exportSheetMusic('low-and-high.json', 'export-abc.abc');

  expect(text).toContain('[K:C clef=bass-8]\nC,4 C,4 C,4 C,4');
  expect(text).toContain('[K:C clef=treble+8]\nc4 c4 c4 c4');
});
