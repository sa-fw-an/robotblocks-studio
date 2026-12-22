import { expect, test } from 'vitest';
import { FAMOUS_PROGRESSIONS, fillWith } from '../famous-progressions';
import { emptyBeats } from '../progression';
import type { Progression } from '../progression';

function findFamous(name: string) {
  const found = FAMOUS_PROGRESSIONS.find((famous) => famous.name === name);
  if (found === undefined) throw new Error(`No famous progression ${name}`);
  return found;
}

function emptyProgression(mode: Progression['key']['mode'], barCount: number): Progression {
  return { key: { tonic: 'C', mode }, beatsPerBar: 4, beats: emptyBeats(barCount, 4), cutOff: [] };
}

test('the pop progression fills the first beats with I, V, vi and IV, and empties the rest', () => {
  const filled = fillWith(emptyProgression('major', 2), findFamous('pop'));

  expect(filled.beats).toEqual(['I', 'V', 'vi', 'IV', ...emptyBeats(1, 4)]);
});

test('in a minor key each chord takes its step: ii–V–I becomes ii°–V–i', () => {
  const filled = fillWith(emptyProgression('minor', 1), findFamous('twoFiveOne'));

  expect(filled.beats.slice(0, 3)).toEqual(['ii°', 'V', 'i']);
});

test('chords past the last beat are kept as cut off', () => {
  const filled = fillWith(emptyProgression('major', 1), findFamous('canon'));

  expect(filled.beats).toEqual(['I', 'V', 'vi', 'iii']);
  expect(filled.cutOff).toEqual(['IV', 'I', 'IV', 'V']);
});
