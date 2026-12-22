// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import { exportWith, startExportBase } from './export-base';
import { importInto, readFile } from './import-base';

const PLUGINS = [
  'tools',
  'export-abc',
  'export-lilypond',
  'export-musicxml',
  'import-song',
  'import-musicxml',
];

function sungNote(step: string, more: string): string {
  return `<note><pitch><step>${step}</step><octave>4</octave></pitch><duration>1</duration>${more}</note>`;
}

function lyric(verse: number, syllabic: string, text: string): string {
  return `<lyric number="${String(verse)}"><syllabic>${syllabic}</syllabic><text>${text}</text></lyric>`;
}

// "Lit-tle star" on C, D and a tied E, with a second verse on the last note only, then a rest and an F with no words.
const NOTES = [
  sungNote('C', lyric(1, 'begin', 'Lit')),
  sungNote('D', lyric(1, 'end', 'tle')),
  sungNote('E', `<tie type="start"/>${lyric(1, 'single', 'star')}${lyric(2, 'single', 'sky')}`),
  sungNote('E', '<tie type="stop"/>'),
  '<note><rest/><duration>1</duration></note>',
  sungNote('F', ''),
].join('');
const SONG = `<?xml version="1.0"?><score-partwise version="4.0">
<part-list><score-part id="P1"><part-name>Voice</part-name></score-part></part-list>
<part id="P1"><measure number="1"><attributes><divisions>1</divisions>
<time><beats>6</beats><beat-type>4</beat-type></time></attributes>${NOTES}</measure></part></score-partwise>`;

async function startWithSong() {
  const { base } = await startExportBase('no-blocks.json', ['score', ...PLUGINS]);
  importInto(base, 'song.musicxml', new TextEncoder().encode(SONG));
  return base;
}

async function exported(exporter: string): Promise<string> {
  const file = await exportWith(await startWithSong(), exporter);
  return new TextDecoder().decode(file.bytes);
}

test('MusicXML lyrics come in as print blocks inside their notes, a hyphen where the word goes on', async () => {
  const base = await startWithSong();

  const printed = Object.values(base.program.read().blocks)
    .filter((block) => block.name === 'logic.print')
    .map((block) => block.slots?.value);

  expect(printed).toEqual(['Lit-', 'tle', 'star', 'sky']);
});

test('ABC writes a w: line for each verse, a * for a note with no words', async () => {
  const text = await exported('export-abc.abc');

  expect(text).toContain('w: Lit-tle star *\nw: * * sky *\n');
});

test('LilyPond writes each verse under the staff, a _ for a note with no words', async () => {
  const text = await exported('export-lilypond.lilypond');

  expect(text).toContain('partOneVerseOne = \\lyricmode {\n  "Lit" -- "tle" "star" _\n}');
  expect(text).toContain('partOneVerseTwo = \\lyricmode {\n  _ _ "sky" _\n}');
  expect(text).toContain('\\new Lyrics \\lyricsto "partOneSung" \\partOneVerseTwo');
});

test('MusicXML written and read again has the same words on the same notes', async () => {
  const base = await startWithSong();
  const file = await exportWith(base, 'export-musicxml.musicxml');

  const read = readFile(base, 'song.musicxml', file.bytes);

  const notes = 'songs' in read ? read.songs[0]?.song.parts[0]?.notes : [];
  expect(notes?.map((note) => note.lyrics)).toEqual([
    ['Lit-'],
    ['tle'],
    ['star', 'sky'],
    undefined,
  ]);
});
