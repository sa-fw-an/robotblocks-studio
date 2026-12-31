// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import { note, notesOf, onePart, readSong } from './read-score';

// Two divisions a quarter note, so a quarter note lasts 2 and an eighth 1.
const DIVISIONS = '<attributes><divisions>2</divisions></attributes>';
const CHORD_E =
  '<note><chord/><pitch><step>E</step><octave>4</octave></pitch><duration>4</duration>';

test('each note lasts its duration in divisions, one after another', () => {
  expect(notesOf(onePart([DIVISIONS + note('C4', 2) + note('D4', 1) + note('E4', 1)]))).toEqual([
    'C4 0 1/4',
    'D4 1/4 1/8',
    'E4 3/8 1/8',
  ]);
});

test('a rest takes time and plays nothing; an alter sharpens or flattens the step', () => {
  expect(notesOf(onePart([DIVISIONS + note('F#4', 2) + note('R', 2) + note('Bb4', 2)]))).toEqual([
    'F#4 0 1/4',
    'Bb4 1/2 1/4',
  ]);
});

test('a chord note starts with the note before it and takes no more time', () => {
  const music = DIVISIONS + note('C4', 4) + `${CHORD_E}</note>` + note('G4', 2);

  expect(notesOf(onePart([music]))).toEqual(['C4 0 1/2', 'E4 0 1/2', 'G4 1/2 1/4']);
});

test('a tie starts on one note of a chord, so only that pitch is tied', () => {
  const music = DIVISIONS + note('C4', 4, '<tie type="start"/>') + `${CHORD_E}</note>`;

  expect(notesOf(onePart([music]))).toEqual(['C4 0 1/2 tied', 'E4 0 1/2']);
});

test('backup goes back to write a second voice under the first, and forward skips ahead', () => {
  const voiceOne = note('E4', 2) + note('F4', 2);
  const voiceTwo =
    '<backup><duration>4</duration></backup><forward><duration>2</duration></forward>';

  expect(notesOf(onePart([DIVISIONS + voiceOne + voiceTwo + note('C4', 2)]))).toEqual([
    'E4 0 1/4',
    'F4 1/4 1/4',
    'C4 1/4 1/4',
  ]);
});

test('triplets last exactly their durations: three in a quarter note are 1/12 each', () => {
  const triplet =
    '<time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>';
  const music =
    '<attributes><divisions>3</divisions></attributes>' + note('C4', 1, triplet).repeat(3);

  expect(notesOf(onePart([music]))).toEqual(['C4 0 1/12', 'C4 1/12 1/12', 'C4 1/6 1/12']);
});

test('a cue note takes time but plays nothing', () => {
  const cue =
    '<note><cue/><pitch><step>D</step><octave>4</octave></pitch><duration>2</duration></note>';

  expect(notesOf(onePart([DIVISIONS + note('C4', 2) + cue + note('E4', 2)]))).toEqual([
    'C4 0 1/4',
    'E4 1/2 1/4',
  ]);
});

// A grace `<note>` of a pitch like `D4`, with its `<grace>` and any other elements before the pitch.
function grace(pitch: string, before: string, after = ''): string {
  const place = `<step>${pitch[0] ?? 'C'}</step><octave>${pitch.at(-1) ?? '4'}</octave>`;
  return `<note>${before}<pitch>${place}</pitch>${after}</note>`;
}

test('a slashed grace note plays at the start of its main note, which plays the rest', () => {
  const music = DIVISIONS + grace('B3', '<grace slash="yes"/>') + note('C4', 2) + note('E4', 2);

  expect(notesOf(onePart([music]))).toEqual(['B3 0 1/32', 'C4 1/32 7/32', 'E4 1/4 1/4']);
});

test('an unslashed grace note plays its written type and dots, here a dotted 16th note', () => {
  const music = DIVISIONS + grace('D4', '<grace/>', '<type>16th</type><dot/>') + note('C4', 2);

  expect(notesOf(onePart([music]))).toEqual(['D4 0 3/32', 'C4 3/32 5/32']);
});

test('a grace chord sounds together, and the main chord starts after it', () => {
  const graceChord = grace('D4', '<grace/>') + grace('F4', '<grace/><chord/>');
  const music = DIVISIONS + graceChord + note('C4', 4) + `${CHORD_E}</note>`;

  expect(notesOf(onePart([music]))).toEqual(['D4 0 1/4', 'F4 0 1/4', 'C4 1/4 1/4', 'E4 1/4 1/4']);
});

test('a grace note of a broken type or with far too many dots is still read', () => {
  const oddType = grace('D4', '<grace/>', '<type>constructor</type>');
  const manyDots = grace('D4', '<grace/>', `<type>16th</type>${'<dot/>'.repeat(2000)}`);

  expect(notesOf(onePart([DIVISIONS + oddType + note('C4', 2)]))).toHaveLength(2);
  expect(notesOf(onePart([DIVISIONS + manyDots + note('C4', 2)]))).toHaveLength(2);
});

test('grace notes before a rest are left out', () => {
  const music = DIVISIONS + grace('D4', '<grace/>') + note('R', 2) + note('C4', 2);

  expect(notesOf(onePart([music]))).toEqual(['C4 1/4 1/4']);
});

test('grace notes that end a measure play at the end of the last chord, and not in the next measure', () => {
  const graces = grace('D4', '<grace/>', '<type>16th</type>').repeat(2);
  const chord = DIVISIONS + note('C4', 4) + `${CHORD_E}</note>`;

  expect(notesOf(onePart([chord + graces, note('G4', 2)]))).toEqual([
    'C4 0 3/8',
    'E4 0 3/8',
    'D4 3/8 1/16',
    'D4 7/16 1/16',
    'G4 1/2 1/4',
  ]);
});

test('grace notes that end a voice take time from that voice only', () => {
  const upper = note('C5', 4) + grace('D5', '<grace/>', '<type>eighth</type>');
  const lower = '<backup><duration>4</duration></backup>' + note('C4', 4);

  expect(notesOf(onePart([DIVISIONS + upper + lower]))).toEqual([
    'C5 0 3/8',
    'D5 3/8 1/8',
    'C4 0 1/2',
  ]);
});

test('grace notes between a rest and the bar line are left out', () => {
  const music = DIVISIONS + note('C4', 2) + note('R', 2) + grace('D4', '<grace/>');

  expect(notesOf(onePart([music]))).toEqual(['C4 0 1/4']);
});

// Written in D major (two sharps) for a B flat clarinet, which sounds a letter and two semitones lower.
const CLARINET =
  '<attributes><divisions>2</divisions><key><fifths>2</fifths></key><transpose><diatonic>-1</diatonic><chromatic>-2</chromatic></transpose></attributes>';

test('a B flat clarinet part written in D major sounds a tone lower, in C major', () => {
  const clarinet = onePart([CLARINET + note('D4', 2) + note('F#4', 2) + note('C#4', 2)]);

  expect(notesOf(clarinet)).toEqual(['C4 0 1/4', 'E4 1/4 1/4', 'B3 1/2 1/4']);
  expect(readSong(clarinet).song.changes).toContainEqual({
    at: { top: 0, bottom: 1 },
    kind: 'key',
    key: { tonic: 'C', mode: 'major' },
  });
});

test('the part plays its MIDI program, and takes its name from the part list', () => {
  const instrument =
    '<score-instrument id="P1-I1"><instrument-name>Violin</instrument-name></score-instrument><midi-instrument id="P1-I1"><midi-program>41</midi-program></midi-instrument>';
  const part = readSong(onePart([DIVISIONS + note('A4', 2)], instrument)).song.parts[0];

  expect(part?.name).toBe('Piano');
  expect(part?.instrument).toBe('program 40');
});
