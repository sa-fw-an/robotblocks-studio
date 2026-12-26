import { expect, test } from 'vitest';
import { FakeFailure } from '../../../base/kernel/tests/run-block';
import note from '../blocks/note';
import pitch from '../blocks/pitch';
import relativePitch from '../blocks/relative-pitch';
import transpose from '../blocks/transpose';
import { makeFakeWorld, mouthOf, runBlock } from './fake-world';

function playAfter(first: string, name: string, octave: string): unknown {
  const world = makeFakeWorld({
    mouths: [mouthOf([pitch, { pitch: first }]), mouthOf([relativePitch, { name, octave }])],
  });
  runBlock(note, world, { value: '1/4' });
  runBlock(note, world, { value: '1/4' });
  const played = world.sent.filter((message) => message.name === 'music.notePlayed');
  return (played[1]?.data as { pitches: string[] }).pitches[0];
}

test.each([
  { first: 'sol 4', name: 'do', plays: 'do 5' },
  { first: 'do 4', name: 'mi', plays: 'mi 4' },
  { first: 'do 4', name: 'ti', plays: 'ti 3' },
  { first: 'do 4', name: 'sol', plays: 'sol 3' },
  { first: 'ti 4', name: 're', plays: 're 5' },
  { first: 'sol 4', name: 'sol', plays: 'sol 4' },
])('after $first, $name in the current octave plays the nearest one, $plays', (given) => {
  expect(playAfter(given.first, given.name, 'current')).toBe(given.plays);
});

test('a pitch six semitones away, as near above as below, stays in the last octave', () => {
  expect(playAfter('fa 4', 'ti', 'current')).toBe('ti 4');
  expect(playAfter('ti 4', 'fa', 'current')).toBe('fa 4');
});

test('next is an octave above the nearest pitch and previous an octave below', () => {
  expect(playAfter('sol 4', 'do', 'next')).toBe('do 6');
  expect(playAfter('sol 4', 'do', 'previous')).toBe('do 4');
});

test('a transpose around both notes moves them alike, so the step between them stays', () => {
  const world = makeFakeWorld({
    mouths: [
      mouthOf([note, { value: '1/4' }], [note, { value: '1/4' }]),
      mouthOf([pitch, { pitch: 'do 4' }]),
      mouthOf([relativePitch, { name: 'mi', octave: 'current' }]),
    ],
  });

  runBlock(transpose, world, { semitones: 12 });

  const played = world.sent.filter((message) => message.name === 'music.notePlayed');
  expect(played.map(({ data }) => (data as { pitches: string[] }).pitches)).toEqual([
    ['do 5'],
    ['mi 5'],
  ]);
});

test('a name that is no pitch stops the thread with an error', () => {
  expect(() =>
    runBlock(relativePitch, makeFakeWorld(), { name: 'hum', octave: 'current' }),
  ).toThrow(new FakeFailure('notPitch', { value: 'hum' }));
});
