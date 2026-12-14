import { expect, test } from 'vitest';
import note from '../blocks/note';
import pitch from '../blocks/pitch';
import rest from '../blocks/rest';
import musicMemory from '../memory';
import type { Sounding } from '../memory';
import { makeFakeWorld, mouthOf, runInside } from './fake-world';
import type { FakeWorld } from './fake-world';

const C4 = 48;
const D4 = 50;
const G4 = 55;
const QUARTER_SECONDS = 2 / 3; // a 1/4 note at the default 90 beats per minute

// Plays a 1/4 note, its pitches from the next mouth, and gives back what its thread lists while it sounds.
function soundingWhilePlaying(world: FakeWorld): Sounding | null {
  const start = world.now;
  const run = runInside(note, world.ctx, { value: '1/4' });
  while (world.now === start) run.next();
  const sounding = structuredClone(world.ctx.memory(musicMemory).sounding);
  while (run.next().done !== true);
  return sounding;
}

const FIFTH = mouthOf([pitch, { pitch: 'C4' }], [pitch, { pitch: 'G4' }]);
const D4_ALONE = mouthOf([pitch, { pitch: 'D4' }]);

test('while a note sounds, its thread lists its pitches as semitones; once it ends, nothing', () => {
  const world = makeFakeWorld({ mouths: [FIFTH] });

  expect(soundingWhilePlaying(world)).toEqual({ semitones: [C4, G4], since: 0, before: [] });
  expect(world.ctx.memory(musicMemory).sounding).toBeNull();
});

test('with A4 tuned to 415 Hz, the sounding pitches keep their names', () => {
  const world = makeFakeWorld({ mouths: [FIFTH], settings: { a4: 415 } });

  expect(soundingWhilePlaying(world)?.semitones).toEqual([C4, G4]);
});

test('a note right after another lists the pitches before it', () => {
  const world = makeFakeWorld({ mouths: [FIFTH, D4_ALONE] });
  soundingWhilePlaying(world);

  expect(soundingWhilePlaying(world)).toEqual({
    semitones: [D4],
    since: QUARTER_SECONDS,
    before: [C4, G4],
  });
});

test('after a rest, a note lists nothing before it', () => {
  const world = makeFakeWorld({ mouths: [FIFTH, mouthOf([rest]), D4_ALONE] });
  soundingWhilePlaying(world);
  const restNote = runInside(note, world.ctx, { value: '1/4' });
  while (restNote.next().done !== true);

  expect(soundingWhilePlaying(world)?.before).toEqual([]);
});

test('the Status tool sees the beat and bar the latest note started on', () => {
  const world = makeFakeWorld({ mouths: [FIFTH, FIFTH, FIFTH, FIFTH, FIFTH, FIFTH] });
  for (let played = 0; played < 6; played++) soundingWhilePlaying(world);

  const thread = world.ctx.memory(musicMemory);
  expect([thread.beat, thread.bar]).toEqual([{ top: 2, bottom: 1 }, 2]);
});
