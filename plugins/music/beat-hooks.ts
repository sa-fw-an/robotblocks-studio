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

// v3 keeps one action per kind of hook (one per beat for strong beats); a new one replaces it. Every-beat hooks add up.
function replaces(newHook: BeatHook, oldHook: BeatHook): boolean {
  if (newHook.every !== oldHook.every) return false;
  if (newHook.every === 'beat') return newHook.action === oldHook.action;
  if (newHook.every === 'strong-beat' && oldHook.every === 'strong-beat') {
    return newHook.beat === oldHook.beat;
  }
  return true;
}

/** Records a beat hook in this thread's music memory, in place of one it replaces (11 §5.5). */
export function addBeatHook(ctx: BlockCtx, hook: BeatHook): void {
  if (findActionStack(ctx, hook.action) === undefined) ctx.fail('noAction', { name: hook.action });
  const thread = ctx.memory(musicMemory);
  thread.beatHooks = [...thread.beatHooks.filter((other) => !replaces(hook, other)), hook];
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

// Every beat that starts inside the note, counted exactly from the end of the pickup (07 §7).
function beatTimesInside(note: NoteSpan, pickup: Fraction): number[] {
  const { beatValue } = note.meter;
  const times: number[] = [];
  for (let beat = firstBeatFrom(note.before, pickup, beatValue); ; beat++) {
    const place = addFractions(pickup, multiplyFractions(makeFraction(beat, 1), beatValue));
    if (!isBefore(place, note.after)) return times;
    times.push(secondsAt(note.stretch, place));
  }
}

const PULSES_PER_COMPOUND_BEAT = 3;
const QUADRUPLE = 4;
const QUADRUPLE_STRONG_BEATS = [1, 3];

// The strong beats before any on-strong-beat runs. v3 knew only 2/4, 3/4, 4/4 and 6/8 (v3 MeterActions.js
// setMeter); a meter of 6, 9 or 12 is compound, strong every third pulse, and 4 beats are strong on 1 and 3.
function defaultStrongBeats(beatsPerBar: number): number[] {
  if (beatsPerBar === QUADRUPLE) return QUADRUPLE_STRONG_BEATS;
  const isCompound =
    beatsPerBar > PULSES_PER_COMPOUND_BEAT && beatsPerBar % PULSES_PER_COMPOUND_BEAT === 0;
  if (!isCompound) return [1];
  const beats = beatsPerBar / PULSES_PER_COMPOUND_BEAT;
  return Array.from({ length: beats }, (_beat, index) => 1 + index * PULSES_PER_COMPOUND_BEAT);
}

function strongBeatsOf(thread: MusicThreadMemory): number[] {
  const hookBeats = thread.beatHooks.flatMap((hook) =>
    hook.every === 'strong-beat' ? [hook.beat] : [],
  );
  if (hookBeats.length > 0 || thread.meter === null) return hookBeats;
  return defaultStrongBeats(thread.meter.beatsPerBar);
}

function isWholeNumber(fraction: Fraction, wholeNumber: number): boolean {
  return fraction.top === wholeNumber * fraction.bottom;
}

// As in v3, strong and weak beats are checked only where a note starts, which may be part way through a beat.
function startsOnHook(hook: BeatHook, note: NoteSpan, start: NoteStart): boolean {
  if (start.beatOfBar.top === 0) return false;
  if (hook.every === 'weak-beat') {
    const isAfterFirstBeat = isBefore(makeFraction(1, 1), start.beatOfBar);
    return (
      isAfterFirstBeat && !start.strongBeats.some((beat) => isWholeNumber(start.beatOfBar, beat))
    );
  }
  if (hook.every !== 'strong-beat') return false;
  // A strong beat past the end of the bar means every so many beats, counted from the first beat (v3 factorList).
  if (hook.beat > note.meter.beatsPerBar) {
    const beatNumber = addFractions(start.beatsAfterPickup, makeFraction(1, 1));
    return beatNumber.bottom === 1 && beatNumber.top % hook.beat === 0;
  }
  return isWholeNumber(start.beatOfBar, hook.beat);
}

/** Where a note starts: its beat of the bar (0 in the pickup), the beats since the pickup, and the strong beats then. */
type NoteStart = { beatOfBar: Fraction; beatsAfterPickup: Fraction; strongBeats: number[] };

function hookTimes(hook: BeatHook, note: NoteSpan, start: NoteStart, pickup: Fraction): number[] {
  const startTime = secondsAt(note.stretch, note.before);
  if (hook.every === 'beat') return beatTimesInside(note, pickup);
  if (hook.every === 'note') return [startTime];
  return startsOnHook(hook, note, start) ? [startTime] : [];
}

function noteStartOf(thread: MusicThreadMemory, note: NoteSpan): NoteStart {
  const sincePickup = subtractFractions(note.before, thread.pickup);
  return {
    beatOfBar: beatOfBar(note.before, thread.pickup, note.meter),
    beatsAfterPickup: divideFractions(sincePickup, note.meter.beatValue),
    strongBeats: strongBeatsOf(thread),
  };
}

/** The actions this thread's beat hooks start while a note plays, earliest first (11 §5.5). */
export function findHelperStarts(
  ctx: BlockCtx,
  thread: MusicThreadMemory,
  note: NoteSpan,
): HelperStart[] {
  if (thread.beatHooks.length === 0) return [];
  const start = noteStartOf(thread, note);
  const starts: HelperStart[] = [];
  for (const hook of thread.beatHooks) {
    const stack = findActionStack(ctx, hook.action);
    if (stack === undefined) continue;
    const isInThread = hook.every !== 'beat';
    for (const time of hookTimes(hook, note, start, thread.pickup)) {
      starts.push({ time, stack, isInThread });
    }
  }
  return starts.toSorted((first, second) => first.time - second.time);
}

// v3 gives on-every-beat a companion turtle that reads its owner's notes (v3 turtles.companionTurtle).
function startBeatHelper(ctx: BlockCtx, stack: BlockId): void {
  const helper = ctx.startThread(stack, { helper: true });
  ctx.sharedMemory(musicMemory).beatHelperOwners[String(helper)] = ctx.thread.id;
}

/** Waits to the end of a note, starting each action at its exact time on the way (06 §5.2). */
export function* waitThroughNote(
  ctx: BlockCtx,
  note: { end: number; helperStarts: readonly HelperStart[] },
): MayPause<void> {
  for (const start of note.helperStarts) {
    yield* ctx.waitUntil(start.time);
    // v3 queues these actions on the note's own turtle, so they read and change this thread (v3 MeterActions.js).
    if (start.isInThread) yield* ctx.runStack(start.stack);
    else startBeatHelper(ctx, start.stack);
  }
  yield* ctx.waitUntil(note.end);
}
