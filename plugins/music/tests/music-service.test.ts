import type { MayPause } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import note from '../blocks/note';
import hertz from '../blocks/hertz';
import pitch from '../blocks/pitch';
import setPan from '../blocks/set-pan';
import tie from '../blocks/tie';
import { makeMusicService } from '../music-service';
import { makeFakeApi } from './fake-api';
import { makeFakeWorld, mouthOf, runBlock, runInside } from './fake-world';
import type { FakeWorld } from './fake-world';

const SOL_4 = { name: 'sol', octave: 4 };

// The drums plugin calls the service with its own block's ctx; music's api reaches the same sound.
function musicFor(world: FakeWorld) {
  return makeMusicService(makeFakeApi({ sound: world.sound }).api);
}

function runToEnd(run: MayPause<unknown>): void {
  for (;;) {
    if (run.next().done === true) return;
  }
}

test('a drum inside a note plays as a hit at the note time, for the note length', () => {
  const world: FakeWorld = makeFakeWorld({
    mouths: [
      function* (ctx) {
        yield* musicFor(world).playDrum(ctx, 'drums.kick');
        return undefined;
      },
    ],
  });

  runBlock(note, world, { value: '1/2' });

  expect(world.sound.hits).toEqual([
    { channel: '1/drums.kick', instrument: 'drums.kick', at: 0, length: 4 / 3, volume: 50 },
  ]);
  expect(world.sent[0]?.data).toMatchObject({ drums: ['drums.kick'] });
});

test('A drum outside a note: plays as a 1/4 note, and the thread waits for it', () => {
  const world = makeFakeWorld();

  runToEnd(musicFor(world).playDrum(world.ctx, 'drums.snare'));

  expect(world.sound.hits).toMatchObject([{ instrument: 'drums.snare', at: 0, length: 2 / 3 }]);
  expect(world.now).toBe(2 / 3);
});

test("a drum outside a note is reported on the calling block's thread, at its run time", () => {
  const world = makeFakeWorld();
  const { api, sent } = makeFakeApi({ sound: world.sound });

  runToEnd(makeMusicService(api).playDrum(world.ctx, 'drums.snare'));

  expect(sent).toEqual([]);
  expect(world.sent).toMatchObject([{ name: 'music.notePlayed', runTime: 0 }]);
});

test('set drum for pitches makes every pitch play that drum, and gives back the one it replaced', () => {
  const world = makeFakeWorld({ mouths: [mouthOf([pitch, { pitch: SOL_4 }])] });
  const music = musicFor(world);

  expect(music.setDrumForPitches(world.ctx, 'drums.kick')).toBeUndefined();
  runBlock(note, world, { value: '1/4' });
  expect(music.setDrumForPitches(world.ctx, undefined)).toBe('drums.kick');
  runBlock(pitch, world, { pitch: SOL_4 });

  expect(world.sound.hits).toMatchObject([{ instrument: 'drums.kick' }]);
  expect(world.sound.notes).toMatchObject([{ at: 2 / 3 }]);
});

test('a pitch mapped to a drum plays that drum from then on, and the mapping plays nothing itself', () => {
  const world = makeFakeWorld({
    mouths: [mouthOf([pitch, { pitch: SOL_4 }]), mouthOf([pitch, { pitch: SOL_4 }])],
  });

  runToEnd(musicFor(world).mapPitchesToDrum(world.ctx, 'drums.kick'));
  runBlock(note, world, { value: '1/4' });

  expect(world.sound.notes).toEqual([]);
  expect(world.sound.hits).toMatchObject([{ instrument: 'drums.kick', at: 0 }]);
});

test('hertz map to a drum, and play it, by their nearest pitch', () => {
  const world = makeFakeWorld({
    mouths: [mouthOf([hertz, { hz: 391 }]), mouthOf([hertz, { hz: 393 }])],
  });

  runToEnd(musicFor(world).mapPitchesToDrum(world.ctx, 'drums.kick'));
  runBlock(note, world, { value: '1/4' });

  expect(world.sound.notes).toEqual([]);
  expect(world.sound.hits).toMatchObject([{ instrument: 'drums.kick' }]);
});

test('a pitch not mapped to a drum still plays as a pitch', () => {
  const world = makeFakeWorld({
    mouths: [
      mouthOf([pitch, { pitch: SOL_4 }]),
      mouthOf([pitch, { pitch: { name: 'la', octave: 4 } }]),
    ],
  });

  runToEnd(musicFor(world).mapPitchesToDrum(world.ctx, 'drums.kick'));
  runBlock(note, world, { value: '1/4' });

  expect(world.sound.hits).toEqual([]);
  expect(world.sound.notes).toHaveLength(1);
});

test('a drum volume makes that drum play at its own volume, and leaves other drums at the note volume', () => {
  const world: FakeWorld = makeFakeWorld({
    mouths: [
      function* (ctx) {
        yield* musicFor(world).playDrum(ctx, 'drums.kick');
        yield* musicFor(world).playDrum(ctx, 'drums.snare');
        return undefined;
      },
    ],
  });

  musicFor(world).setDrumVolume(world.ctx, 'drums.kick', 90);
  runBlock(note, world, { value: '1/4' });

  expect(world.sound.hits).toMatchObject([
    { instrument: 'drums.kick', volume: 90 },
    { instrument: 'drums.snare', volume: 50 },
  ]);
});

test('a drum struck in the first note of a tie keeps its own volume', () => {
  const world: FakeWorld = makeFakeWorld({
    mouths: [
      mouthOf([note, { value: '1/4' }], [note, { value: '1/4' }]),
      function* (ctx) {
        yield* runInside(pitch, ctx, { pitch: SOL_4 });
        yield* musicFor(world).playDrum(ctx, 'drums.snare');
        return undefined;
      },
      mouthOf([pitch, { pitch: SOL_4 }]),
    ],
  });

  musicFor(world).setDrumVolume(world.ctx, 'drums.snare', 90);
  runBlock(tie, world);

  expect(world.sound.notes).toMatchObject([{ at: 0, volume: 50 }]);
  expect(world.sound.hits).toMatchObject([{ instrument: 'drums.snare', at: 0, volume: 90 }]);
});

test('a drum volume also sets the volume of pitches played as that drum', () => {
  const world = makeFakeWorld({ mouths: [mouthOf([pitch, { pitch: SOL_4 }])] });
  const music = musicFor(world);

  music.setDrumVolume(world.ctx, 'drums.tom', 20);
  music.setDrumForPitches(world.ctx, 'drums.tom');
  runBlock(note, world, { value: '1/4' });

  expect(world.sound.hits).toMatchObject([{ instrument: 'drums.tom', volume: 20 }]);
});

test('set pan pans the drums a thread plays too', () => {
  const world: FakeWorld = makeFakeWorld();

  runBlock(setPan, world, { pan: 40 });
  runToEnd(musicFor(world).playDrum(world.ctx, 'drums.kick'));

  expect(world.sound.hits).toMatchObject([{ instrument: 'drums.kick', pan: 40 }]);
});

test('reading another thread gives its last pitch as a pitch number, its notes played and its note value', () => {
  const LA_4 = { name: 'la', octave: 4 };
  const player = makeFakeWorld({ mouths: [mouthOf([pitch, { pitch: LA_4 }])] });
  runBlock(note, player, { value: '1/2' });
  const reader = makeFakeWorld();
  reader.ctx.memoryOf = (_thread, definition) => player.ctx.memory(definition);

  expect(musicFor(reader).readPlayed(reader.ctx, 2)).toEqual({
    pitchNumber: 9,
    wholeNotesPlayed: { top: 1, bottom: 2 },
    noteValue: { top: 1, bottom: 2 },
  });
});

test('a thread that played nothing reads as sol 4 and no notes, and an ended one as undefined', () => {
  const quiet = makeFakeWorld();
  const reader = makeFakeWorld();
  const music = musicFor(reader);

  expect(music.readPlayed(reader.ctx, 2)).toBeUndefined();
  reader.ctx.memoryOf = (_thread, definition) => quiet.ctx.memory(definition);
  expect(music.readPlayed(reader.ctx, 2)).toEqual({
    pitchNumber: 7,
    wholeNotesPlayed: { top: 0, bottom: 1 },
    noteValue: 0,
  });
});
