import { expect, test } from 'vitest';
import note from '../blocks/note';
import pitch from '../blocks/pitch';
import musicMemory from '../memory';
import { makeFakeWorld, mouthOf, runInside } from './fake-world';

test('while a note sounds, its thread lists the hertz of its pitches; once it ends, none', () => {
  const world = makeFakeWorld({
    mouths: [mouthOf([pitch, { pitch: 'C4' }], [pitch, { pitch: 'G4' }])],
  });
  const run = runInside(note, world.ctx, { value: '1/4' });

  while (world.now === 0) run.next();
  const whileSounding = [...world.ctx.memory(musicMemory).soundingHertz];
  while (run.next().done !== true);

  expect(whileSounding).toEqual([expect.closeTo(261.63, 1), expect.closeTo(392, 0)]);
  expect(world.ctx.memory(musicMemory).soundingHertz).toEqual([]);
});
