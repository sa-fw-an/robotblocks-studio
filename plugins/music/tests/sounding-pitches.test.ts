import { expect, test } from 'vitest';
import note from '../blocks/note';
import pitch from '../blocks/pitch';
import musicMemory from '../memory';
import { makeFakeWorld, mouthOf, runInside } from './fake-world';
import type { FakeWorld } from './fake-world';

const C4 = 48;
const G4 = 55;

// Plays a 1/4 note of C4 and G4, and gives back the semitones its thread lists while it sounds.
function soundingWhilePlaying(world: FakeWorld): number[] {
  const run = runInside(note, world.ctx, { value: '1/4' });
  while (world.now === 0) run.next();
  const sounding = [...world.ctx.memory(musicMemory).soundingSemitones];
  while (run.next().done !== true);
  return sounding;
}

function worldWithFifth(settings: Record<string, number> = {}): FakeWorld {
  const mouths = [mouthOf([pitch, { pitch: 'C4' }], [pitch, { pitch: 'G4' }])];
  return makeFakeWorld({ mouths, settings });
}

test('while a note sounds, its thread lists its pitches as semitones; once it ends, none', () => {
  const world = worldWithFifth();

  expect(soundingWhilePlaying(world)).toEqual([C4, G4]);
  expect(world.ctx.memory(musicMemory).soundingSemitones).toEqual([]);
});

test('with A4 tuned to 415 Hz, the sounding pitches keep their names', () => {
  expect(soundingWhilePlaying(worldWithFifth({ a4: 415 }))).toEqual([C4, G4]);
});
