import { isList, isPlainObject } from '@rbs/plugin-api';
import type { BlockCtx, PlainValue, ThreadStartCtx } from '@rbs/plugin-api';
import type { DrumsNamesService } from '../drums/services';
import type { HeardNote } from '../music/services';
import memory from './memory';

export const DRUM_TRIGGER = 'dance.drumPlayed';
export const NOTE_TRIGGER = 'dance.notePlayed';

/** The choice of `when-drum-plays` that any drum starts. */
export const ANY_DRUM = 'any';

const DANCE_STARTS = ['dance.when-drum-plays', 'dance.when-note-plays'];
// Thread ids count from 1 in each run.
const FIRST_THREAD = 1;

/** Whether a drum trigger's data holds this kind of drum. */
export function hasDrum(data: PlainValue, kind: string): boolean {
  if (kind === ANY_DRUM) return true;
  return isPlainObject(data) && isList(data.kinds) && data.kinds.includes(kind);
}

/** Marks a thread that a dance block starts. A tap plays on with the last run's memory, whose sounds are over, so they go. */
export function noticeThread(ctx: ThreadStartCtx): void {
  if (ctx.thread.id === FIRST_THREAD) {
    Object.assign(ctx.sharedMemory(memory), { sounds: [], lastPitch: null });
  }
  const top = ctx.program.read().blocks[ctx.thread.stack];
  if (top !== undefined && DANCE_STARTS.includes(top.name)) ctx.memory(memory).isDancing = true;
}

function rememberSound(ctx: BlockCtx, { start, length, hertz, volume }: HeardNote): void {
  const shared = ctx.sharedMemory(memory);
  const stillSounding = shared.sounds.filter((sound) => sound.end > start);
  shared.sounds = [...stillSounding, { start, end: start + length, volume }];
  if (hertz.length === 0) return;
  const { lastPitch } = shared;
  const together = lastPitch !== null && lastPitch.start === start ? [lastPitch.hertz] : [];
  shared.lastPitch = { start, hertz: Math.max(...hertz, ...together) };
}

/** Remembers a note for the Value blocks, then starts the stacks that wait for it. */
export function hearNote(names: DrumsNamesService, ctx: BlockCtx, note: HeardNote): void {
  if (note.volume === 0) return;
  rememberSound(ctx, note);
  // A dancing stack may play notes too. They start no stack, or two such stacks could start each other for ever.
  if (ctx.memory(memory).isDancing) return;
  // With a groove a note may sound later than its block runs.
  const at = note.start;
  if (note.drums.length > 0) {
    const kinds = note.drums.flatMap((drum) => names.kindOf(drum) ?? []);
    ctx.trigger(DRUM_TRIGGER, { kinds }, { at });
  }
  if (note.hertz.length > 0) ctx.trigger(NOTE_TRIGGER, {}, { at });
}
