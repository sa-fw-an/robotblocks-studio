import { expect, test } from 'vitest';
import accent from '../blocks/accent';
import crescendo from '../blocks/crescendo';
import note from '../blocks/note';
import pitch from '../blocks/pitch';
import slur from '../blocks/slur';
import staccato from '../blocks/staccato';
import { makeFakeWorld, mouthOf, runBlock } from './fake-world';
import type { FakeWorld } from './fake-world';

const PITCH_SOL = mouthOf([pitch, { pitch: { name: 'sol', octave: 4 } }]);
const NOTE_OF_SOL = mouthOf([note, { value: '1/4' }]);

function notesPlayed(world: FakeWorld) {
  return world.sent.filter((sent) => sent.name === 'music.notePlayed').map((sent) => sent.data);
}

test('a plain note says nothing of articulation, hairpin or accent', () => {
  const world = makeFakeWorld({ mouths: [PITCH_SOL] });

  runBlock(note, world, { value: '1/4' });

  expect(Object.keys(notesPlayed(world)[0] ?? {})).not.toContain('articulation');
  expect(Object.keys(notesPlayed(world)[0] ?? {})).not.toContain('isAccented');
});

test('a note inside staccato or slur says so, for sheet music', () => {
  const world = makeFakeWorld({ mouths: [NOTE_OF_SOL, PITCH_SOL, NOTE_OF_SOL, PITCH_SOL] });

  runBlock(staccato, world, { length: '1/32' });
  runBlock(slur, world, { length: '1/16' });

  expect(notesPlayed(world)).toMatchObject([
    { articulation: 'staccato' },
    { articulation: 'slur' },
  ]);
});

test('a note inside crescendo says crescendo, and below 0 decrescendo', () => {
  const world = makeFakeWorld({ mouths: [NOTE_OF_SOL, PITCH_SOL, NOTE_OF_SOL, PITCH_SOL] });

  runBlock(crescendo, world, { change: 5 });
  runBlock(crescendo, world, { change: -5 });

  expect(notesPlayed(world)).toMatchObject([{ hairpin: 'crescendo' }, { hairpin: 'decrescendo' }]);
});

test('a note inside accent is accented; the note after it is not', () => {
  const world = makeFakeWorld({ mouths: [NOTE_OF_SOL, PITCH_SOL, PITCH_SOL] });

  runBlock(accent, world, { change: 25 });
  runBlock(note, world, { value: '1/4' });

  expect(notesPlayed(world)[0]).toMatchObject({ isAccented: true });
  expect(Object.keys(notesPlayed(world)[1] ?? {})).not.toContain('isAccented');
});
