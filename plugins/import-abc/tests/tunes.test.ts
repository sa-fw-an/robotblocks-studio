import { expect, test } from 'vitest';
import { handedBars, notesOf, readSongs, readText } from './read-tune';

function changesOf(text: string): unknown[] {
  return readSongs(text)[0]?.song.changes ?? [];
}

const AT_START = { at: { top: 0, bottom: 1 } };

test('the header gives the tempo, meter and key the tune starts with', () => {
  expect(changesOf('X:1\nM:6/8\nL:1/8\nQ:3/8=40\nK:Gm\nG\n')).toEqual([
    { ...AT_START, kind: 'tempo', quartersPerMinute: 60 },
    { ...AT_START, kind: 'meter', beats: 6, beatValue: { top: 1, bottom: 8 } },
    { ...AT_START, kind: 'key', key: { tonic: 'G', mode: 'minor' } },
  ]);
});

test('M:C is 4/4, and the old Q:120 counts unit notes a minute', () => {
  expect(changesOf('X:1\nM:C\nL:1/8\nQ:120\nK:C\nG\n').slice(0, 2)).toEqual([
    { ...AT_START, kind: 'tempo', quartersPerMinute: 60 },
    { ...AT_START, kind: 'meter', beats: 4, beatValue: { top: 1, bottom: 4 } },
  ]);
});

test('with no L: field, the unit is 1/16 under a meter of 3/4, else 1/8', () => {
  expect(notesOf('X:1\nM:2/4\nK:C\nC\n')).toEqual(['C4 0 1/16']);
  expect(notesOf('X:1\nM:3/4\nK:C\nC\n')).toEqual(['C4 0 1/8']);
});

test('a mode takes its own signature: D dorian has no sharps', () => {
  const text = 'X:1\nL:1/8\nK:D dor\nF C\n';

  expect(notesOf(text)).toEqual(['F4 0 1/8', 'C4 1/8 1/8']);
  expect(changesOf(text)).toContainEqual({
    ...AT_START,
    kind: 'key',
    key: { tonic: 'D', mode: 'dorian' },
  });
});

test('accidentals after the key change the signature, and with exp they are all of it', () => {
  expect(notesOf('X:1\nL:1/8\nK:D =c\nF c\n')).toEqual(['F#4 0 1/8', 'C5 1/8 1/8']);
  expect(notesOf('X:1\nL:1/8\nK:D exp _b\nF B\n')).toEqual(['F4 0 1/8', 'Bb4 1/8 1/8']);
});

test('inline fields change the key, meter and tempo at their place in the music', () => {
  const text = 'X:1\nL:1/4\nK:C\nC [K:A][M:3/4][Q:1/4=60] C\n';

  expect(notesOf(text)).toEqual(['C4 0 1/4', 'C#4 1/4 1/4']);
  expect(changesOf(text).slice(1)).toEqual([
    { at: { top: 1, bottom: 4 }, kind: 'key', key: { tonic: 'A', mode: 'major' } },
    { at: { top: 1, bottom: 4 }, kind: 'meter', beats: 3, beatValue: { top: 1, bottom: 4 } },
    { at: { top: 1, bottom: 4 }, kind: 'tempo', quartersPerMinute: 60 },
  ]);
});

test('each voice is a part named by its V: field, and all start together', () => {
  const text = 'X:1\nL:1/4\nV:1 name="Tune"\nV:2 clef=bass nm="Bass"\nK:C\n[V:1] c d\n[V:2] C,2\n';
  const parts = readSongs(text)[0]?.song.parts ?? [];

  expect(parts.map((part) => part.name)).toEqual(['Tune', 'Bass']);
  expect(notesOf(text, 1)).toEqual(['C3 0 1/2']);
});

test.each([
  ['treble', 'C4'],
  ['bass', 'C4'],
  ['treble-8', 'C3'],
  ['treble+8', 'C5'],
  ['bass-8', 'C3'],
  ['bass+8', 'C5'],
])('a note written C under clef=%s sounds as %s', (clef, sounds) => {
  expect(notesOf(`X:1\nL:1/4\nK:C clef=${clef}\nC\n`)).toEqual([`${sounds} 0 1/4`]);
});

test('a clef may leave out clef=, in a key or a voice', () => {
  expect(notesOf('X:1\nL:1/4\nK:G treble-8\nC\n')).toEqual(['C3 0 1/4']);
  expect(notesOf('X:1\nL:1/4\nV:T treble-8\nK:C\nC\n')).toEqual(['C3 0 1/4']);
});

test('an octave clef holds for its voice until a key field changes the clef', () => {
  const text = 'X:1\nL:1/4\nV:1 clef=treble-8\nK:C\nC [K:C clef=treble+8] D [K:C clef=treble] E\n';

  expect(notesOf(text)).toEqual(['C3 0 1/4', 'D5 1/4 1/4', 'E4 1/2 1/4']);
});

test('a voice on a percussion clef is a drum part, each note a drum by its staff place', () => {
  const text = 'X:1\nL:1/4\nV:1 clef=perc\nK:C\nF c\n';
  const part = readSongs(text)[0]?.song.parts[0];

  expect(part?.isDrums).toBe(true);
  expect(notesOf(text)).toEqual(['drum on F4 0 1/4', 'drum on C5 1/4 1/4']);
});

test('repeat signs and endings mark each bar, so the bars can be played in order', () => {
  handedBars.length = 0;

  notesOf('X:1\nL:1/4\nK:C\n|: C :| D |1 E :|2 F |] G\n');

  expect(handedBars[0]).toEqual([
    { startsRepeat: true, endsRepeat: 2, endings: [], isRepeatedAfterJump: false, jumps: [] },
    { startsRepeat: false, endsRepeat: 0, endings: [], isRepeatedAfterJump: false, jumps: [] },
    { startsRepeat: false, endsRepeat: 2, endings: [1], isRepeatedAfterJump: false, jumps: [] },
    { startsRepeat: false, endsRepeat: 0, endings: [2], isRepeatedAfterJump: false, jumps: [] },
    { startsRepeat: false, endsRepeat: 0, endings: [], isRepeatedAfterJump: false, jumps: [] },
  ]);
});

test('[1 and [2 after a bar line, and ::, mark endings and a repeat both ends', () => {
  handedBars.length = 0;

  notesOf('X:1\nL:1/4\nK:C\nC :: D | [1 E :| [2,3 F |]\n');

  expect(handedBars[0]?.map((bar) => [bar.startsRepeat, bar.endsRepeat, bar.endings])).toEqual([
    [false, 2, []],
    [true, 0, []],
    [false, 2, [1]],
    [false, 0, [2, 3]],
  ]);
});

test('jump decorations mark their bars: segno, D.S. al Coda, Da Coda, coda and fine', () => {
  handedBars.length = 0;

  notesOf('X:1\nL:1/4\nK:C\n!segno! C | !dacoda! D | !D.S.alcoda! E | !coda! F !fine! |]\n');

  expect(handedBars[0]?.map((bar) => bar.jumps)).toEqual([
    ['segno'],
    ['toCoda'],
    ['dalSegno'],
    ['coda', 'fine'],
  ]);
});

test('!D.C.!, !dacapo! and the older +D.C.+ are a jump back to the start', () => {
  handedBars.length = 0;

  notesOf('X:1\nL:1/4\nK:C\nC !D.C.! | D !dacapo! | E +D.C.+ | F !trill! |\n');

  expect(handedBars[0]?.map((bar) => bar.jumps)).toEqual([['daCapo'], ['daCapo'], ['daCapo'], []]);
});

test('a jump written after the last bar line is kept, in a bar of its own', () => {
  handedBars.length = 0;

  notesOf('X:1\nL:1/4\nK:C\nC | D |] !D.C.!\n');

  expect(handedBars[0]?.map((bar) => bar.jumps)).toEqual([[], [], ['daCapo']]);
});

test('a jump written in one voice is given to every voice, so all jump together', () => {
  handedBars.length = 0;

  notesOf('X:1\nL:1/4\nK:C\nV:1\nC | D !D.C.! |]\nV:2\nE | F |]\n');

  expect(handedBars.map((bars) => bars.map((bar) => bar.jumps))).toEqual([
    [[], ['daCapo']],
    [[], ['daCapo']],
  ]);
});

function instrumentsOf(text: string): string[] {
  return (readSongs(text)[0]?.song.parts ?? []).map((part) => part.instrument);
}

test('a voice with no MIDI program plays the piano, program 0', () => {
  expect(instrumentsOf('X:1\nK:C\nC\n')).toEqual(['program 0']);
});

test('%%MIDI program in the header plays every voice that names none', () => {
  expect(instrumentsOf('X:1\n%%MIDI program 40\nK:C\nV:1\nC\nV:2\nE\n')).toEqual([
    'program 40',
    'program 40',
  ]);
});

test('%%MIDI program after a V: field in the header sets that voice, even after its channel', () => {
  const text =
    'X:1\nV:1\n%%MIDI program 73\nV:2\n%%MIDI program 2 42 % cello\nK:C\n[V:1] c\n[V:2] C\n';

  expect(instrumentsOf(text)).toEqual(['program 73', 'program 42']);
});

test('%%MIDI program in the music sets its voice before its first note, not after', () => {
  const text = 'X:1\nK:C\nV:1\n%%MIDI program 24\nC\n%%MIDI program 56\nD\n';

  expect(instrumentsOf(text)).toEqual(['program 24']);
});

test('%%MIDI channel 10 makes a drum part, each pitch a General MIDI drum key', () => {
  const text = 'X:1\nL:1/4\nK:C\nV:1\n%%MIDI channel 10\n^F,, D,,\n';
  const part = readSongs(text)[0]?.song.parts[0];

  expect(part?.isDrums).toBe(true);
  expect(notesOf(text)).toEqual(['drum key 42 0 1/4', 'drum key 38 1/4 1/4']);
});

test('a file of several tunes gives each tune with its title', () => {
  const songs = readSongs('X:1\nT:Jig\nK:C\nC\n\nX:2\nT:Reel\nK:G\nD\n');

  expect(songs.map((song) => song.title)).toEqual(['Jig', 'Reel']);
});

test('the file header before the first tune holds for every tune', () => {
  expect(notesOf('L:1/2\n\nX:1\nK:C\nC\n')).toEqual(['C4 0 1/2']);
});

test('a file with no X: line holds no tune', () => {
  expect(readText('just some words')).toEqual({ problem: 'noTune' });
});

test('a first bar shorter than the meter is a pickup at the start', () => {
  const text = 'X:1\nM:3/4\nL:1/4\nK:C\nG | c2 e | d c B | c2 |]\n';

  expect(changesOf(text)).toContainEqual({
    ...AT_START,
    kind: 'pickup',
    length: { top: 1, bottom: 4 },
  });
});

test('a full first bar, or a tune of one short bar, has no pickup', () => {
  const kinds = (text: string) => readSongs(text)[0]?.song.changes.map((change) => change.kind);

  expect(kinds('X:1\nM:3/4\nL:1/4\nK:C\nc d e | c2 e |]\n')).not.toContain('pickup');
  expect(kinds('X:1\nM:3/4\nL:1/4\nK:C\nG\n')).not.toContain('pickup');
  expect(kinds('X:1\nM:3/4\nL:1/4\nK:C\nG |]\n')).not.toContain('pickup');
});
