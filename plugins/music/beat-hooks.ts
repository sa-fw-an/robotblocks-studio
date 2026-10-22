import {
  addFractions,
  divideFractions,
  makeFraction,
  multiplyFractions,
  subtractFractions,
} from '@rbs/plugin-api';
import type { BlockCtx, BlockId, Fraction, MayPause } from '@rbs/plugin-api';
import { beatOfBar } from './bar-place';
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

// The beat of the bar a strong-beat hook waits for, or 0 for every other hook.
function strongBeatOf(hook: BeatHook): number {
  return hook.every === 'strong-beat' ? hook.beat : 0;
}

function isSameHook(first: BeatHook, second: BeatHook): boolean {
  return (
    first.every === second.every &&
    first.action === second.action &&
    strongBeatOf(first) === strongBeatOf(second)
  );
}

/** Records a beat hook in this thread's music memory. Setting the same one twice keeps one (11 §5.5). */
export function addBeatHook(ctx: BlockCtx, hook: BeatHook): void {
  if (findActionStack(ctx, hook.action) === undefined) ctx.fail('noAction', { name: hook.action });
  const hooks = ctx.memory(musicMemory).beatHooks;
  if (!hooks.some((other) => isSameHook(other, hook))) hooks.push(hook);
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

/** A beat that starts inside a note: its run time, and its beat of the bar (0 in the pickup). */
type Beat = { time: number; beatOfBar: number };

// Every beat that starts inside the note, counted exactly from the end of the pickup (07 §7).
function beatsInside(note: NoteSpan, pickup: Fraction): Beat[] {
  const { beatValue } = note.meter;
  const beats: Beat[] = [];
  for (let beat = firstBeatFrom(note.before, pickup, beatValue); ; beat++) {
    const place = addFractions(pickup, multiplyFractions(makeFraction(beat, 1), beatValue));
    if (!isBefore(place, note.after)) return beats;
    beats.push({
      time: secondsAt(note.stretch, place),
      beatOfBar: beatOfBar(place, pickup, note.meter),
    });
  }
}

// As in v3, a weak beat is any beat but the first of the bar that has no strong-beat hook of its own.
function hookTimes(hook: BeatHook, note: NoteSpan, beats: Beat[], strongBeats: number[]) {
  switch (hook.every) {
    case 'note':
      return [secondsAt(note.stretch, note.before)];
    case 'beat':
      return beats.map((beat) => beat.time);
    case 'strong-beat':
      return beats.filter((beat) => beat.beatOfBar === hook.beat).map((beat) => beat.time);
    case 'weak-beat':
      return beats
        .filter((beat) => beat.beatOfBar > 1 && !strongBeats.includes(beat.beatOfBar))
        .map((beat) => beat.time);
  }
}

/** The helper threads this thread's beat hooks start while a note plays, earliest first (11 §5.5). */
export function findHelperStarts(
  ctx: BlockCtx,
  thread: MusicThreadMemory,
  note: NoteSpan,
): HelperStart[] {
  if (thread.beatHooks.length === 0) return [];
  const beats = beatsInside(note, thread.pickup);
  const strongBeats = thread.beatHooks.map(strongBeatOf);
  const starts: HelperStart[] = [];
  for (const hook of thread.beatHooks) {
    const stack = findActionStack(ctx, hook.action);
    if (stack === undefined) continue;
    for (const time of hookTimes(hook, note, beats, strongBeats)) starts.push({ time, stack });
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
