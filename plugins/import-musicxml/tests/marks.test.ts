// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import { note, notesOf, onePart } from './read-score';

const STACCATO = '<notations><articulations><staccato/></articulations></notations>';

function dynamics(mark: string): string {
  return `<direction><direction-type><dynamics><${mark}/></dynamics></direction-type></direction>`;
}

test('a note with a staccato articulation is staccato', () => {
  expect(notesOf(onePart([note('C4', 1, STACCATO) + note('D4', 1)]))).toEqual([
    'C4 0 1/4 staccato',
    'D4 1/4 1/4',
  ]);
});

test('a dynamics direction gives its volume to every note after it, into the next measures', () => {
  const measures = [note('C4', 1) + dynamics('p') + note('D4', 1), note('E4', 1)];

  expect(notesOf(onePart(measures))).toEqual([
    'C4 0 1/4',
    'D4 1/4 1/4 volume 30',
    'E4 1/2 1/4 volume 30',
  ]);
});

test('a dynamics mark on a note holds from that note on, and a mark no volume knows changes nothing', () => {
  const forte = '<notations><dynamics><f/></dynamics></notations>';
  const music = dynamics('p') + note('C4', 1, forte) + dynamics('sfz') + note('D4', 1);

  expect(notesOf(onePart([music]))).toEqual(['C4 0 1/4 volume 65', 'D4 1/4 1/4 volume 65']);
});

test('dynamics marks count from their time, not from where the file writes them', () => {
  const voiceOne = note('C4', 1) + dynamics('f') + note('D4', 1);
  const voiceTwo = '<backup><duration>2</duration></backup>' + dynamics('p') + note('E3', 2);

  expect(notesOf(onePart([voiceOne + voiceTwo]))).toEqual([
    'C4 0 1/4 volume 30',
    'D4 1/4 1/4 volume 65',
    'E3 0 1/2 volume 30',
  ]);
});

test('a dynamics direction with an offset starts where the offset puts it', () => {
  const later =
    '<direction><direction-type><dynamics><f/></dynamics></direction-type><offset>1</offset></direction>';

  expect(notesOf(onePart([later + note('C4', 1) + note('D4', 1)]))).toEqual([
    'C4 0 1/4',
    'D4 1/4 1/4 volume 65',
  ]);
});
