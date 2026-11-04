// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import { handedBars, note, notesOf, onePart } from './read-score';

function direction(types: string, sound = ''): string {
  return `<direction><direction-type>${types}</direction-type>${sound}</direction>`;
}

function jumpsOf(measures: string[]): unknown[] {
  handedBars.length = 0;
  notesOf(onePart(measures.map((music) => music + note('C4', 1))));
  return handedBars[0]?.map((bar) => bar.jumps) ?? [];
}

test('sound attributes mark the jumps: segno, To Coda, D.S., coda and fine', () => {
  const measures = [
    direction('<segno/>', '<sound segno="s1"/>'),
    direction('<words>To Coda</words>', '<sound tocoda="c1"/>'),
    direction('<words>D.S. al Coda</words>', '<sound dalsegno="s1"/>'),
    direction('<coda/>', '<sound coda="c1"/>') + '<sound fine="yes"/>',
  ];

  expect(jumpsOf(measures)).toEqual([['segno'], ['toCoda'], ['dalSegno'], ['coda', 'fine']]);
});

test('dacapo="yes" is a D.C., and dacapo="no" is none', () => {
  const measures = ['<sound dacapo="yes"/>', '<sound dacapo="no"/>'];

  expect(jumpsOf(measures)).toEqual([['daCapo'], []]);
});

test('a direction with no sound jump is read by its words and signs', () => {
  const measures = [
    direction('<words>D.C. al Fine</words>'),
    direction('<words>Dal Segno</words>'),
    direction('<words>Fine</words>'),
    direction('<words>To Coda</words>'),
    direction('<segno/>'),
    '<barline location="left"><coda/></barline>',
    direction('<words>dolce</words>'),
  ];

  expect(jumpsOf(measures)).toEqual([
    ['daCapo'],
    ['dalSegno'],
    ['fine'],
    ['toCoda'],
    ['segno'],
    ['coda'],
    [],
  ]);
});

test('a backward repeat with after-jump="yes" is repeated after the jump', () => {
  handedBars.length = 0;
  const repeat =
    '<barline location="right"><repeat direction="backward" after-jump="yes"/></barline>';

  notesOf(onePart([note('C4', 1) + repeat]));

  expect(handedBars[0]?.[0]?.isRepeatedAfterJump).toBe(true);
});

test('a jump written in one part is given to every part', () => {
  handedBars.length = 0;
  const dacapo = '<sound dacapo="yes"/>';

  notesOf(`<score-partwise>
    <part-list><score-part id="P1"><part-name>A</part-name></score-part><score-part id="P2"><part-name>B</part-name></score-part></part-list>
    <part id="P1"><measure>${note('C4', 1)}</measure></part>
    <part id="P2"><measure>${note('E4', 1)}${dacapo}</measure></part>
  </score-partwise>`);

  expect(handedBars[0]?.[0]?.jumps).toEqual(['daCapo']);
});
