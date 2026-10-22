import {
  addFractions,
  divideFractions,
  makeFraction,
  multiplyFractions,
  subtractFractions,
} from '@rbs/plugin-api';
import type { BlockCtx, BlockId, Fraction, MayPause } from '@rbs/plugin-api';
import { secondsAt } from './beat-time';
import musicMemory from './memory';
import type { BeatHook, HelperStart, Meter, MusicThreadMemory, TempoStretch } from './memory';

// Actions belong to logic, so music finds them by the Start block's full name (06 §6.3).
const ACTION_BLOCK = 'logic.action';

function isSameName(first: string, second: string): boolean {
  return first.trim().toLowerCase() === second.trim().toLowerCase();
}

/** The top block of the action with this name, if the project has one. */
function findActionStack(ctx: BlockCtx, name: string): BlockId | undefined {
  const found = ctx.findStacks(ACTION_BLOCK).find((stack) => {
    return typeof stack.slots.name === 'string' && isSameName(stack.slots.name, name);
  });
  return found?.id;
}

/** Records a beat hook in this thread's music memory. Setting the same one twice keeps one (11 §5.5). */
export function addBeatHook(ctx: BlockCtx, hook: BeatHook): void {
  if (findActionStack(ctx, hook.action) === undefined) ctx.fail('noAction', { name: hook.action });
  const hooks = ctx.memory(musicMemory).beatHooks;
  const isSet = hooks.some((other) => other.every === hook.every && other.action === hook.action);
  if (!isSet) hooks.push(hook);
}

function isBefore(first: Fraction, second: Fraction): boolean {
  return subtractFractions(second, first).top > 0;
}

/** Where a note sits in the music: its tempo stretch, its place before and after, and the meter it plays in. */
type NoteSpan = { stretch: TempoStretch; before: Fraction; after: Fraction; meter: Meter };

// The first beat at or after `place`, counted from the end of the pickup, so beats in the pickup count below 0.
function firstBeatFrom(place: Fraction, pickup: Fraction, beatValue: Fraction): number {
  const beats = divideFractions(subtractFractions(place, pickup), beatValue);
  return Math.ceil(beats.top / beats.bottom);
}

// The run time of every beat that starts inside the note, counted exactly from the end of the pickup (07 §7).
function beatTimes(note: NoteSpan, pickup: Fraction): number[] {
  const { beatValue } = note.meter;
  const times: number[] = [];
  for (let beat = firstBeatFrom(note.before, pickup, beatValue); ; beat++) {
    const place = addFractions(pickup, multiplyFractions(makeFraction(beat, 1), beatValue));
    if (!isBefore(place, note.after)) return times;
    times.push(secondsAt(note.stretch, place));
  }
}

/** The helper threads this thread's beat hooks start while a note plays, earliest first (11 §5.5). */
export function findHelperStarts(
  ctx: BlockCtx,
  thread: MusicThreadMemory,
  note: NoteSpan,
): HelperStart[] {
  const starts: HelperStart[] = [];
  for (const hook of thread.beatHooks) {
    const stack = findActionStack(ctx, hook.action);
    if (stack === undefined) continue;
    const times =
      hook.every === 'note'
        ? [secondsAt(note.stretch, note.before)]
        : beatTimes(note, thread.pickup);
    for (const time of times) starts.push({ time, stack });
  }
  return starts.toSorted((first, second) => first.time - second.time);
}

/** Waits to the end of a note, starting each helper thread at its exact time on the way (06 §5.2). */
export function* waitThroughNote(
  ctx: BlockCtx,
  note: { end: number; helperStarts: readonly HelperStart[] },
): MayPause<void> {
  for (const start of note.helperStarts) {
    yield* ctx.waitUntil(start.time);
    ctx.startThread(start.stack, { helper: true });
  }
  yield* ctx.waitUntil(note.end);
}
