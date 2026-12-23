import { expect, test } from 'vitest';
import { FakeFailure } from '../../../base/kernel/tests/run-block';
import arpeggio from '../blocks/arpeggio';
import chord from '../blocks/chord';
import chordNote from '../blocks/chord-note';
import defineChord from '../blocks/define-chord';
import note from '../blocks/note';
import pitch from '../blocks/pitch';
import rest from '../blocks/rest';
import setKey from '../blocks/set-key';
import { makeFakeWorld, mouthOf, runBlock } from './fake-world';
import type { FakeWorld } from './fake-world';

function playedPitches(world: FakeWorld): unknown[] {
  return world.sent
    .filter((message) => message.name === 'music.notePlayed')
    .map((message) => (message.data as { pitches: string[] }).pitches);
}

test('chord plays a chord made by define-chord, spelled by its intervals', () => {
  const world = makeFakeWorld({
    mouths: [
      mouthOf(
        [chordNote, { steps: 0, semitones: 0 }],
        [chordNote, { steps: 0, semitones: 3 }],
        [chordNote, { steps: 0, semitones: 14 }],
        [chordNote, { steps: 0, semitones: -5 }],
      ),
      mouthOf([note, { value: '1/4' }]),
      mouthOf([pitch, { pitch: 'C 4' }]),
    ],
  });

  runBlock(defineChord, world, { name: 'custom' });
  runBlock(chord, world, { chord: 'custom' });

  expect(playedPitches(world)).toEqual([['C 4', 'E♭ 4', 'D 5', 'G 3']]);
});

test('a chord note counts its semitones from its scale step, so the chord follows the key', () => {
  const world = makeFakeWorld({
    mouths: [
      mouthOf([chordNote, { steps: 2, semitones: 0 }], [chordNote, { steps: 3, semitones: 1 }]),
      mouthOf([note, { value: '1/4' }]),
      mouthOf([pitch, { pitch: 'C 4' }]),
    ],
  });

  runBlock(setKey, world, { key: 'C', mode: 'minor' });
  runBlock(defineChord, world, { name: 'mine' });
  runBlock(chord, world, { chord: 'mine' });

  expect(playedPitches(world)).toEqual([['C 4', 'E♭ 4', 'G♭ 4']]);
});

test('a rest inside define-chord is a silent turn in an arpeggio', () => {
  const world = makeFakeWorld({
    mouths: [
      mouthOf(
        [chordNote, { steps: 0, semitones: 0 }],
        [rest, {}],
        [chordNote, { steps: 0, semitones: 7 }],
      ),
      mouthOf([note, { value: '1/4' }]),
      mouthOf([pitch, { pitch: 'C 4' }]),
    ],
  });

  runBlock(defineChord, world, { name: 'custom' });
  runBlock(arpeggio, world, { chord: 'custom' });

  expect(playedPitches(world)).toEqual([['C 4'], [], ['G 4']]);
});

test('the custom chord is an error until define-chord makes one', () => {
  expect(() => runBlock(chord, makeFakeWorld(), { chord: 'custom' })).toThrow(
    new FakeFailure('noChord'),
  );
});
