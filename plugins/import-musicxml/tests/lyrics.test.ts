// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import { note, onePart, readSong } from './read-score';

function lyricsOf(...lyrics: string[]): string[] | undefined {
  const measure = `<attributes><divisions>1</divisions></attributes>${note('C4', 1, lyrics.join(''))}`;
  return readSong(onePart([measure])).song.parts[0]?.notes[0]?.lyrics;
}

test('a syllable whose word goes on ends with a hyphen; the end of a word does not', () => {
  expect(lyricsOf('<lyric><syllabic>begin</syllabic><text>Twin</text></lyric>')).toEqual(['Twin-']);
  expect(lyricsOf('<lyric><syllabic>end</syllabic><text>kle</text></lyric>')).toEqual(['kle']);
});

test('verses go by their number, and one silent under a later verse is dots', () => {
  const second = '<lyric number="2"><text>sky</text></lyric>';

  expect(lyricsOf(second)).toEqual(['...', 'sky']);
  expect(lyricsOf(second, '<lyric number="1"><text>star</text></lyric>')).toEqual(['star', 'sky']);
});

test('two syllables on one note are joined by an undertie, and a held syllable adds no words', () => {
  expect(lyricsOf('<lyric><text>the</text><elision/><text>air</text></lyric>')).toEqual([
    'the‿air',
  ]);
  expect(lyricsOf('<lyric><extend type="stop"/></lyric>')).toBeUndefined();
});
