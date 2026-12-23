// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import { heardNotes, importInto, readFile, startEmpty } from './import-base';

// 1300 bars each played 16 times is more than the 20000 bars a file may play.
const BAR_COUNT = 1300;

function encode(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

// The hertz of each pitch heard. At 120 quarter notes a minute each quarter note lasts half a second.
const C4 = '261.6';
const D4 = '293.7';
const E4 = '329.6';
const F4 = '349.2';
const G4 = '392.0';

/** Each pitch heard, in time order, as its hertz, checking each is a quarter note after the last. */
async function heardInOrder(fileName: string, text: string): Promise<string[]> {
  const imported = await startEmpty();
  importInto(imported, fileName, encode(text));
  const heard = await heardNotes(imported);
  heard.forEach((note, index) => {
    expect(note.startsWith(`${(index * 0.5).toFixed(3)} 0.500 `)).toBe(true);
  });
  return heard.map((note) => note.split(' ')[2] ?? '');
}

test('an ABC tune with D.S. al Coda plays to the coda sign after going back to the segno', async () => {
  const tune =
    'X:1\nL:1/4\nQ:1/4=120\nK:C\nC | !segno! D | E !dacoda! | F !D.S.alcoda! | !coda! G |]\n';

  expect(await heardInOrder('song.abc', tune)).toEqual([C4, D4, E4, F4, D4, E4, G4]);
});

test('an ABC tune with D.C. al Fine plays its repeat once after the jump, and stops at Fine', async () => {
  const tune = 'X:1\nL:1/4\nQ:1/4=120\nK:C\n|: C :| D !fine! | E !D.C.alfine! |]\n';

  expect(await heardInOrder('song.abc', tune)).toEqual([C4, C4, D4, E4, C4, D4]);
});

function measure(step: string, more = ''): string {
  const pitch = `<pitch><step>${step}</step><octave>4</octave></pitch>`;
  return `<measure>${more}<note>${pitch}<duration>1</duration></note></measure>`;
}

test('a MusicXML score with D.S. al Coda plays to the coda after going back to the segno', async () => {
  const sound = (attribute: string) => `<direction><sound ${attribute}/></direction>`;
  const measures = [
    measure('C', '<attributes><divisions>1</divisions></attributes>'),
    measure('D', sound('segno="s"')),
    measure('E', sound('tocoda="c"')),
    measure('F', sound('dalsegno="s"')),
    measure('G', sound('coda="c"')),
  ];
  const score =
    '<score-partwise><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>' +
    `<part id="P1">${measures.join('')}</part></score-partwise>`;

  expect(await heardInOrder('song.musicxml', score)).toEqual([C4, D4, E4, F4, D4, E4, G4]);
});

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

test('an ABC voice that rests for 3 bars with Z3 goes back and stops with the others', async () => {
  const tune =
    'X:1\nL:1/4\nM:1/4\nQ:1/4=120\nV:1\nV:2\nK:C\n' +
    '[V:1] C | C | C | C !fine! | C !D.C.alfine! |]\n[V:2] G | Z3 | G |]\n';
  const imported = await startEmpty();
  importInto(imported, 'song.abc', encode(tune));

  const heard = await heardNotes(imported);

  const lowNotes = heard.filter((note) => note.endsWith(G4));
  expect(lowNotes.map((note) => note.split(' ')[0])).toEqual(['0.000', '2.000', '2.500']);
});

/** When each note heard starts, in seconds, to the millisecond. */
async function startsOf(fileName: string, text: string): Promise<number[]> {
  const imported = await startEmpty();
  importInto(imported, fileName, encode(text));
  return (await heardNotes(imported)).map((note) => Number(note.split(' ')[0]));
}

test('an ABC tune that goes back plays the bar at the tempo it was written under', async () => {
  // Half a second a note, then a whole second in the middle, then half a second again.
  const tune = 'X:1\nL:1/4\nQ:1/4=120\nK:C\nC | D !fine! | [Q:1/4=60] E !D.C.alfine! |]\n';

  expect(await startsOf('song.abc', tune)).toEqual([0, 0.5, 1, 2, 2.5]);
});

test("one voice's tempo holds when every voice goes back to a bar under it", async () => {
  const tune =
    'X:1\nL:1/4\nQ:1/4=120\nV:1\nV:2\nK:C\n' +
    '[V:1] C | [Q:1/4=60] D | !segno! E | F !D.S.! |]\n[V:2] z | z | z | z |]\n';

  expect(await startsOf('song.abc', tune)).toEqual([0, 0.5, 1.5, 2.5, 3.5, 4.5]);
});

test('a MusicXML score that goes back to its start plays at the tempo it started with', async () => {
  const slow = '<direction><sound tempo="60"/></direction>';
  const goBack = '<direction><sound dacapo="yes"/></direction>';
  const measures = [
    measure('C', '<attributes><divisions>1</divisions></attributes>'),
    measure('D', slow + goBack),
  ];
  const score =
    '<score-partwise><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>' +
    `<part id="P1">${measures.join('')}</part></score-partwise>`;

  expect(await startsOf('song.musicxml', score)).toEqual([0, 0.5, 1.5, 2]);
});
