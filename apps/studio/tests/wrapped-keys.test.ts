// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import { exportWith, startExportBase } from './export-base';
import { heardNotes, importInto, startEmpty } from './import-base';
import { exportSheetMusic } from './sheet-music-base';

// wrapped-keys.json plays do and mi in G sharp major (8 sharps), then in D flat minor (8 flats).
// Sheet music writes them as A flat major and C sharp minor, which sound the same.
test('a key past seven sharps or flats exported as ABC and imported again sounds the same', async () => {
  const { base: original } = await startExportBase('wrapped-keys.json', ['export-abc']);
  const file = await exportWith(original, 'export-abc.abc');
  const imported = await startEmpty();

  importInto(imported, 'song.abc', file.bytes);

  expect(await heardNotes(imported)).toEqual(await heardNotes(original));
});

test('a key past seven sharps or flats is named in LilyPond as the key that sounds the same', async () => {
  const text = await exportSheetMusic('wrapped-keys.json', 'export-lilypond.lilypond');

  expect(text).toContain('\\key aes \\major');
  expect(text).toContain('\\key cis \\minor');
});
