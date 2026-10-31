import type { BlockCtx, MayPause } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import note from '../blocks/note';
import pitch from '../blocks/pitch';
import { makeMusicService } from '../music-service';
import { makeFakeApi } from './fake-api';
import { makeFakeWorld, mouthOf, runBlock, runInside } from './fake-world';
import type { FakeWorld } from './fake-world';

// The fake gives every block one ctx; a real block's ctx carries its own id.
function asBlock(ctx: BlockCtx, block: string): BlockCtx {
  return { ...ctx, block };
}

function musicFor(world: FakeWorld) {
  return makeMusicService(makeFakeApi({ sound: world.sound }).api);
}

function runToEnd(run: MayPause<void>): void {
  for (;;) {
    if (run.next().done === true) return;
  }
}

test('music.notePlayed names the note block and the block of each pitch, in pitch order', () => {
  const world = makeFakeWorld({
    mouths: [
      function* (ctx) {
        yield* runInside(pitch, asBlock(ctx, 'p1'), { pitch: 'C4' });
        yield* runInside(pitch, asBlock(ctx, 'p2'), { pitch: 'E4' });
        return undefined;
      },
    ],
  });

  runBlock(note, { ...world, ctx: asBlock(world.ctx, 'n1') }, { value: '1/4' });

  expect(world.sent[0]?.data).toMatchObject({
    pitches: ['C 4', 'E 4'],
    block: 'n1',
    pitchBlocks: ['p1', 'p2'],
    drumBlocks: [],
  });
});

test('music.notePlayed gives the hertz each pitch sounds at, in pitch order', () => {
  const world = makeFakeWorld({
    mouths: [mouthOf([pitch, { pitch: 'A4' }], [pitch, { pitch: 'A5' }])],
  });

  runBlock(note, world, { value: '1/4' });

  expect(world.sent[0]?.data).toMatchObject({ hz: [440, 880] });
});

test('music.notePlayed names the block of each drum, in drum order', () => {
  const world: FakeWorld = makeFakeWorld({
    mouths: [
      function* (ctx) {
        yield* musicFor(world).playDrum(asBlock(ctx, 'd1'), 'drums.kick');
        yield* musicFor(world).playDrum(asBlock(ctx, 'd2'), 'drums.snare');
        return undefined;
      },
    ],
  });

  runBlock(note, world, { value: '1/4' });

  expect(world.sent[0]?.data).toMatchObject({
    drums: ['drums.kick', 'drums.snare'],
    drumBlocks: ['d1', 'd2'],
  });
});

test('a pitch played as a drum by set-drum names the pitch block as its drum block', () => {
  const world = makeFakeWorld({
    mouths: [
      function* (ctx) {
        yield* runInside(pitch, asBlock(ctx, 'p1'), { pitch: 'C4' });
        return undefined;
      },
    ],
  });
  musicFor(world).setDrumForPitches(world.ctx, 'drums.tom');

  runBlock(note, world, { value: '1/4' });

  expect(world.sent[0]?.data).toMatchObject({ drums: ['drums.tom'], drumBlocks: ['p1'] });
});

test('a drum outside a note is its own note block', () => {
  const world = makeFakeWorld();

  runToEnd(musicFor(world).playDrum(asBlock(world.ctx, 'd1'), 'drums.snare'));

  expect(world.sent[0]?.data).toMatchObject({ block: 'd1', drumBlocks: ['d1'] });
});
