import type { BlockCtx, MayPause, Signal } from '@rbs/plugin-api';
import type { SoundEffect } from '../sound/services';
import musicMemory from './memory';
import type { MusicThreadMemory } from './memory';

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

/** Runs a Holder's mouth with one more sound effect on every note inside, after the effects already there. */
export function* runMouthWithEffect(
  ctx: BlockCtx,
  effect: SoundEffect,
): MayPause<Signal | undefined> {
  const effects = [...ctx.memory(musicMemory).effects, effect];
  return yield* runMouthWith(ctx, 'effects', effects);
}
