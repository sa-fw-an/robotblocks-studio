// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import { readFile, startEmpty } from './import-base';

// 1300 bars each played 16 times is more than the 20000 bars a file may play.
const BAR_COUNT = 1300;

function encode(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

test('an ABC tune whose repeats would play too long is said kindly, not imported', async () => {
  const bars = `C ${':'.repeat(15)}| `.repeat(BAR_COUNT);
  const base = await startEmpty();

  expect(readFile(base, 'song.abc', encode(`X:1\nK:C\n${bars}\n`))).toEqual({ problem: 'tooLong' });
});

test('a MusicXML score whose repeats would play too long is said kindly, not imported', async () => {
  const measure =
    '<measure><note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration></note>' +
    '<barline location="right"><repeat direction="backward" times="16"/></barline></measure>';
  const score =
    '<score-partwise><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>' +
    `<part id="P1">${measure.repeat(BAR_COUNT)}</part></score-partwise>`;
  const base = await startEmpty();

  expect(readFile(base, 'song.musicxml', encode(score))).toEqual({ problem: 'tooLong' });
});
