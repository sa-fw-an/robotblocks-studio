import type { BlockCtx, MayPause, Signal } from '@rbs/plugin-api';
import type { SoundEffect } from '../sound/services';
import musicMemory from './memory';
import type { MusicThreadMemory, PitchChange } from './memory';

/** Runs a Holder's mouth with one field of music's thread memory changed, then puts it back, so the change is only for the blocks inside. */
export function* runMouthWith<Field extends keyof MusicThreadMemory>(
  ctx: BlockCtx,
  field: Field,
  value: MusicThreadMemory[Field],
): MayPause<Signal | undefined> {
  const thread = ctx.memory(musicMemory);
  const before = thread[field];
  thread[field] = value;
  const signal = yield* ctx.runMouth('do');
  thread[field] = before;
  return signal;
}

/** Runs a Holder's mouth with one more pitch change on every pitch inside, applied before the ones around it. */
export function* runMouthWithPitchChange(
  ctx: BlockCtx,
  change: PitchChange,
): MayPause<Signal | undefined> {
  const pitchChanges = [...ctx.memory(musicMemory).pitchChanges, change];
  return yield* runMouthWith(ctx, 'pitchChanges', pitchChanges);
}

/** Runs a Holder's mouth after `change` has changed the volumes, then puts the volume, every instrument's and every drum's back, as v3 does. */
export function* runMouthKeepingVolumes(
  ctx: BlockCtx,
  change: (thread: MusicThreadMemory) => void,
): MayPause<Signal | undefined> {
  const thread = ctx.memory(musicMemory);
  const before = {
    volume: thread.volume,
    instrumentVolumes: { ...thread.instrumentVolumes },
    drumVolumes: { ...thread.drumVolumes },
  };
  change(thread);
  const signal = yield* ctx.runMouth('do');
  thread.volume = before.volume;
  thread.instrumentVolumes = before.instrumentVolumes;
  thread.drumVolumes = before.drumVolumes;
  return signal;
}

/** Runs a Holder's mouth with each note this much louder than the one before (softer below 0), then puts the volumes back, as v3's crescendo does. */
export function* runMouthWithCrescendo(
  ctx: BlockCtx,
  change: number,
): MayPause<Signal | undefined> {
  const thread = ctx.memory(musicMemory);
  const before = thread.crescendo;
  const signal = yield* runMouthKeepingVolumes(ctx, () => {
    thread.crescendo = change;
  });
  thread.crescendo = before;
  return signal;
}

// v3 chains the effects in this order, and keeps only the innermost of each kind (v3 synthutils.js).
const EFFECT_ORDER: readonly SoundEffect['kind'][] = ['distortion', 'tremolo', 'phaser', 'chorus'];

/** Runs a Holder's mouth with this sound effect on every note inside, in place of one of the same kind. */
export function* runMouthWithEffect(
  ctx: BlockCtx,
  effect: SoundEffect,
): MayPause<Signal | undefined> {
  const others = ctx.memory(musicMemory).effects.filter((other) => other.kind !== effect.kind);
  const effects = [...others, effect].toSorted(
    (first, second) => EFFECT_ORDER.indexOf(first.kind) - EFFECT_ORDER.indexOf(second.kind),
  );
  return yield* runMouthWith(ctx, 'effects', effects);
}
