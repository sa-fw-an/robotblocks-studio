import type { Project, ProjectBlock } from '@rbs/plugin-api';
import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { findLyrics, lyricsOf } from '../lyrics';
import type { PlayedNote } from '../played-notes';

function projectOf(blocks: Record<string, ProjectBlock>): Project {
  return {
    format: 1,
    id: 'p_test',
    title: 'Song',
    created: '2026-12-22T00:00:00Z',
    modified: '2026-12-22T00:00:00Z',
    app: '',
    plugins: [],
    settings: {},
    pluginData: {},
    assets: [],
    stacks: [{ top: 'start', x: 0, y: 0 }],
    blocks,
  };
}

function printOf(value: string, next?: string): ProjectBlock {
  const block = { name: 'logic.print', slots: { value } };
  return next === undefined ? block : { ...block, next };
}

test('the words typed in each print block inside a note are its verses, and a print after it is none', () => {
  const lyrics = findLyrics(
    projectOf({
      start: { name: 'logic.start', inside: { do: 'note' } },
      note: { name: 'music.note', inside: { do: 'first' }, next: 'after' },
      first: printOf('la', 'second'),
      second: printOf('lo'),
      after: printOf('not sung'),
    }),
  );

  expect(lyrics(['note'])).toEqual(['la', 'lo']);
  expect(lyrics(['after'])).toEqual([]);
});

test('a value plugged into a print block, and the dots Phrase Maker writes for no words, are no lyrics', () => {
  const lyrics = findLyrics(
    projectOf({
      start: { name: 'logic.start', inside: { do: 'shown' } },
      shown: { name: 'music.note', inside: { do: 'plugged' }, next: 'silent' },
      plugged: { name: 'logic.print', slots: { value: { block: 'pitch' } } },
      pitch: { name: 'music.current-pitch' },
      silent: { name: 'music.note', inside: { do: 'dots' } },
      dots: printOf('...'),
    }),
  );

  expect(lyrics(['shown'])).toEqual([]);
  expect(lyrics(['silent'])).toEqual([]);
});

test('a note a tie joined from two is sung on the words of the first, found by their pitch blocks', () => {
  const lyrics = findLyrics(
    projectOf({
      start: { name: 'logic.start', inside: { do: 'one' } },
      one: { name: 'music.note', inside: { do: 'pitch1' }, next: 'two' },
      pitch1: { name: 'music.pitch', next: 'words' },
      words: printOf('held'),
      two: { name: 'music.note', inside: { do: 'pitch2' } },
      pitch2: { name: 'music.pitch' },
    }),
  );

  expect(lyrics(['pitch1', 'pitch2', 'two'])).toEqual(['held']);
});

function sung(lyrics: string[]): PlayedNote {
  return {
    pitches: [{ text: 'do 4', hz: 261.63, isHeld: false }],
    drums: [],
    start: makeFraction(0, 1),
    value: makeFraction(1, 4),
    at: 0,
    seconds: 0.5,
    isAccented: false,
    lyrics,
  };
}

test('a hyphen at the end of a syllable says its word goes on, in each verse on its own', () => {
  const written = lyricsOf([sung(['won-', 'sky']), sung(['der-', 'so']), sung(['ful'])]);

  expect(written.map((note) => note.map(({ text, syllable }) => `${text} ${syllable}`))).toEqual([
    ['won begin', 'sky single'],
    ['der middle', 'so single'],
    ['ful end'],
  ]);
});
