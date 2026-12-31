import { expect, test } from 'vitest';
import { notesOf } from './read-tune';

// A tune header in C major with quarter notes as the unit, before the music of each test.
function tune(music: string): string {
  return `X:1\nT:Test\nM:4/4\nL:1/4\nK:C\n${music}\n`;
}

test('a dot makes only the note or chord right after it staccato, not one past a rest or a bar line', () => {
  expect(notesOf(tune('.C D .[EG]'))).toEqual([
    'C4 0 1/4 staccato',
    'D4 1/4 1/4',
    'E4 1/2 1/4 staccato',
    'G4 1/2 1/4 staccato',
  ]);
  expect(notesOf(tune('.z C'))).toEqual(['C4 1/4 1/4']);
  expect(notesOf(tune('C .| D'))).toEqual(['C4 0 1/4', 'D4 1/4 1/4']);
});

test('a dynamics mark gives its volume to every note after it, until the next dynamics mark', () => {
  expect(notesOf(tune('C !p!D | !trill!E +f+F'))).toEqual([
    'C4 0 1/4',
    'D4 1/4 1/4 volume 30',
    'E4 1/2 1/4 volume 30',
    'F4 3/4 1/4 volume 65',
  ]);
});

test('an accent marks only the next note', () => {
  expect(notesOf(tune('!accent!C D'))).toEqual(['C4 0 1/4 accent', 'D4 1/4 1/4']);
});

test('a hairpin holds from its start to its stop, after its last note', () => {
  expect(notesOf(tune('!<(!C D!<)! E'))).toEqual([
    'C4 0 1/4 crescendo',
    'D4 1/4 1/4 crescendo',
    'E4 1/2 1/4',
  ]);
});
