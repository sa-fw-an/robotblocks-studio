import { expect, test } from 'vitest';
import { equalCents, readModeFile, writeModeJson, writeModeScala } from '../mode-files';
import { stepsOfOffsets } from '../mode-pattern';

const TWELVE = { tuning: '', cents: equalCents(12) };
const NINETEEN = { tuning: '', cents: equalCents(19) };
const MAJOR = stepsOfOffsets([0, 2, 4, 5, 7, 9, 11], 12);
const MAJOR_19 = stepsOfOffsets([0, 3, 6, 8, 11, 14, 17], 19);
// Just intonation's 12 steps above C, in cents: C D♭ D E♭ E F F♯ G A♭ A B♭ B.
const JUST = {
  tuning: 'just',
  cents: [1, 16 / 15, 9 / 8, 6 / 5, 5 / 4, 4 / 3, 45 / 32, 3 / 2, 8 / 5, 5 / 3, 9 / 5, 15 / 8].map(
    (ratio) => 1200 * Math.log2(ratio),
  ),
};

function inTwelve(offsets: number[]) {
  return { steps: stepsOfOffsets(offsets, 12), tuning: '' };
}

test('a .scl file of a mode lists each pitch above the tonic in cents, ending with the octave', () => {
  expect(writeModeScala('mode-major.scl', 'major', MAJOR, TWELVE.cents)).toBe(
    '! mode-major.scl\n!\nmajor\n7\n200.00\n400.00\n500.00\n700.00\n900.00\n1100.00\n1200.00\n',
  );
});

test('a .json file of a mode holds its name, 12 steps, and its gaps', () => {
  expect(JSON.parse(writeModeJson('major', { steps: MAJOR, tuning: '' }))).toEqual({
    name: 'major',
    edo: 12,
    pattern: [2, 2, 1, 2, 2, 2, 1],
  });
});

test('a mode written to .scl or .json reads back the same', () => {
  const scala = writeModeScala('m.scl', 'major', MAJOR, TWELVE.cents);
  const json = writeModeJson('major', { steps: MAJOR, tuning: '' });

  expect(readModeFile('m.scl', scala, TWELVE)).toEqual({
    name: 'major',
    mode: inTwelve([0, 2, 4, 5, 7, 9, 11]),
  });
  expect(readModeFile('m.json', json, TWELVE)).toEqual({
    name: 'major',
    mode: inTwelve([0, 2, 4, 5, 7, 9, 11]),
  });
});

test('a .scl file in ratios that land on equal semitones reads too', () => {
  const text = 'Pentatonic\n5\n200.0\n400.0\n700.0\n900.0\n2/1\n';

  expect(readModeFile('p.scl', text, TWELVE)).toEqual({
    name: 'Pentatonic',
    mode: inTwelve([0, 2, 4, 7, 9]),
  });
});

test('a just-intonation .scl file is refused on an equal wheel: it fits no equal steps from 5 to 55', () => {
  const text = 'Just\n3\n5/4\n3/2\n2/1\n';

  expect(readModeFile('just.scl', text, TWELVE)).toEqual({ problem: 'notEqual' });
});

test('on a wheel in just intonation, a just .scl file lands on its own steps', () => {
  const text = 'Just triad\n3\n5/4\n3/2\n2/1\n';

  expect(readModeFile('just.scl', text, JUST)).toEqual({
    name: 'Just triad',
    mode: { steps: stepsOfOffsets([0, 4, 7], 12), tuning: 'just' },
  });
});

test('in just intonation the .scl file has the tuning’s own cents and the .json file its name', () => {
  const steps = stepsOfOffsets([0, 4, 7], 12);

  expect(writeModeScala('t.scl', 'triad', steps, JUST.cents)).toContain(
    '\n386.31\n701.96\n1200.00\n',
  );
  const json = writeModeJson('triad', { steps, tuning: 'just' });
  expect(JSON.parse(json)).toMatchObject({ edo: 12, temperament: 'just' });
  expect(readModeFile('t.json', json, JUST)).toMatchObject({ mode: { tuning: 'just' } });
  expect(readModeFile('t.json', json, TWELVE)).toMatchObject({ mode: { tuning: '' } });
});

test('broken or other files are refused and never run', () => {
  expect(readModeFile('m.json', '{"pattern": "alert(1)"}', TWELVE)).toEqual({ problem: 'badJson' });
  expect(readModeFile('m.json', 'not json', TWELVE)).toEqual({ problem: 'badJson' });
  expect(readModeFile('m.json', '{"edo": 19, "pattern": [18]}', TWELVE)).toEqual({
    problem: 'notEqual',
  });
  expect(readModeFile('m.json', '{"edo": 56, "pattern": [56]}', TWELVE)).toEqual({
    problem: 'notEqual',
  });
  expect(readModeFile('m.scl', 'Name\n2\n100.0\n', TWELVE)).toEqual({ problem: 'badScala' });
  expect(readModeFile('m.txt', '', TWELVE)).toEqual({ problem: 'wrongType' });
});

test('a .json file with no name takes the file name', () => {
  expect(readModeFile('mine.json', '{"edo": 12, "pattern": [12]}', TWELVE)).toEqual({
    name: 'mine',
    mode: inTwelve([0]),
  });
});

test('a mode in 19 steps is written with its own cents and step count, and reads back', () => {
  const scala = writeModeScala('m.scl', 'major', MAJOR_19, NINETEEN.cents);
  const json = writeModeJson('major', { steps: MAJOR_19, tuning: '' });

  expect(scala).toContain('\nmajor\n7\n189.47\n378.95\n505.26\n');
  expect(JSON.parse(json)).toEqual({ name: 'major', edo: 19, pattern: [3, 3, 2, 3, 3, 3, 2] });
  const major19 = { name: 'major', mode: { steps: MAJOR_19, tuning: '' } };
  expect(readModeFile('m.scl', scala, TWELVE)).toEqual(major19);
  expect(readModeFile('m.json', json, TWELVE)).toEqual(major19);
});

test('a .scl file lands on the wheel’s own steps when it fits, else on the fewest that fit', () => {
  const wholeTone = 'Whole tone\n6\n200.0\n400.0\n600.0\n800.0\n1000.0\n2/1\n';
  const on24 = { tuning: '', cents: equalCents(24) };

  expect(readModeFile('w.scl', wholeTone, on24)).toMatchObject({ mode: { steps: { length: 24 } } });
  expect(readModeFile('w.scl', wholeTone, NINETEEN)).toMatchObject({
    mode: { steps: { length: 6 } },
  });
});

test('a .scl file of quarter tones lands on 24 steps', () => {
  const text = 'Quarters\n3\n150.0\n350.0\n1200.0\n';

  expect(readModeFile('q.scl', text, TWELVE)).toEqual({
    name: 'Quarters',
    mode: { steps: stepsOfOffsets([0, 3, 7], 24), tuning: '' },
  });
});

test('a .scl file with an empty description, or cents like .5, reads too, named after the file', () => {
  expect(readModeFile('five.scl', '!\n\n2\n700.0\n2/1\n', TWELVE)).toEqual({
    name: 'five',
    mode: inTwelve([0, 7]),
  });
  // Half a cent is no step of the wheel, but it is a pitch.
  expect(readModeFile('half.scl', 'Half\n2\n.5\n2/1\n', TWELVE)).toEqual({ problem: 'notEqual' });
});

test('a .scl file is read by its count, so text after the last pitch and a name of only digits do no harm', () => {
  const mode = inTwelve([0, 7]);

  expect(readModeFile('m.scl', 'Name\n2\n700.0\n2/1\n\nMade by ear\n', TWELVE)).toEqual({
    name: 'Name',
    mode,
  });
  for (const name of ['12', '3', '2']) {
    expect(readModeFile('m.scl', `${name}\n2\n700.0\n2/1\n`, TWELVE)).toEqual({ name, mode });
  }
  expect(readModeFile('m.scl', 'Name\n3\n700.0\n\n2/1\n', TWELVE)).toEqual({
    problem: 'badScala',
  });
  expect(readModeFile('m.scl', 'Name\n2\nWhat is this\n2/1\n', TWELVE)).toEqual({
    problem: 'badScala',
  });
});
