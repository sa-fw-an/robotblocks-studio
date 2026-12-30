import {
  addFractions,
  compareFractions,
  divideFractions,
  makeFraction,
  multiplyFractions,
  nameKey,
  subtractFractions,
} from '@rbs/plugin-api';
import type { BlockCtx, BlockId, Fraction, MayPause } from '@rbs/plugin-api';
import { beatOfBar, countStartOf } from './bar-place';
import { secondsAt } from './beat-time';
import musicMemory from './memory';
import type {
  BeatHook,
  HelperStart,
  Meter,
  MeterStart,
  MusicThreadMemory,
  PlannedNote,
  TempoStretch,
} from './memory';
import { soundingStack } from './stack-sound';

// Actions belong to logic, so music finds them by the Start block's full name.
const ACTION_BLOCK = 'logic.action';
// The most beats listed for one note or bar, so a huge length or meter can't freeze the page.
const MOST_BEATS = 10_000;

function isSameName(first: string, second: string): boolean {
  return nameKey(first) === nameKey(second);
}

/** The top block of the action with this name, if the project has one. */
export function findActionStack(ctx: BlockCtx, name: string): BlockId | undefined {
  const found = ctx.findStacks(ACTION_BLOCK).find((stack) => {
    return typeof stack.slots.name === 'string' && isSameName(stack.slots.name, name);
  });
  return found?.id;
}

// There is one action per kind of hook (one per beat for strong beats); a new one replaces it. Every-beat hooks add up.
function replaces(newHook: BeatHook, oldHook: BeatHook): boolean {
  if (newHook.every !== oldHook.every) return false;
  if (newHook.every === 'beat') return newHook.action === oldHook.action;
  if (newHook.every === 'strong-beat' && oldHook.every === 'strong-beat') {
    return newHook.beat === oldHook.beat;
  }
  return true;
}

/** Records a beat hook in this thread's music memory, in place of one it replaces. */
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

// The first beat at or after `place`, counted from `countStart`, so beats in the pickup count below 0.
function firstBeatFrom(place: Fraction, countStart: Fraction, beatValue: Fraction): number {
  const beats = divideFractions(subtractFractions(place, countStart), beatValue);
  return Math.ceil(beats.top / beats.bottom);
}

// Every beat that starts inside the note, counted exactly from `countStart`.
function beatTimesInside(note: NoteSpan, countStart: Fraction): number[] {
  const { beatValue } = note.meter;
  const firstBeat = firstBeatFrom(note.before, countStart, beatValue);
  const times: number[] = [];
  for (let count = 0; count < MOST_BEATS; count++) {
    const beat = makeFraction(firstBeat + count, 1);
    const place = addFractions(countStart, multiplyFractions(beat, beatValue));
    if (!isBefore(place, note.after)) break;
    times.push(secondsAt(note.stretch, place));
  }
  return times;
}

const PULSES_PER_COMPOUND_BEAT = 3;
const QUADRUPLE = 4;
const QUADRUPLE_STRONG_BEATS = [1, 3];

// The strong beats before any on-strong-beat runs: a meter of 6, 9 or 12 is compound, strong every third pulse,
// 4 beats are strong on 1 and 3, and any other meter only on 1.
function defaultStrongBeats(beatsPerBar: number): number[] {
  if (beatsPerBar === QUADRUPLE) return QUADRUPLE_STRONG_BEATS;
  const isCompound =
    beatsPerBar > PULSES_PER_COMPOUND_BEAT && beatsPerBar % PULSES_PER_COMPOUND_BEAT === 0;
  if (!isCompound) return [1];
  const beats = Math.min(beatsPerBar / PULSES_PER_COMPOUND_BEAT, MOST_BEATS);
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

// Strong and weak beats are checked only where a note starts, which may be part way through a beat.
function startsOnHook(hook: BeatHook, note: NoteSpan, start: NoteStart): boolean {
  if (start.beatOfBar.top === 0) return false;
  if (hook.every === 'weak-beat') {
    const isAfterFirstBeat = isBefore(makeFraction(1, 1), start.beatOfBar);
    return (
      isAfterFirstBeat && !start.strongBeats.some((beat) => isWholeNumber(start.beatOfBar, beat))
    );
  }
  if (hook.every !== 'strong-beat') return false;
  // A strong beat past the end of the bar means every so many beats, counted from the first beat.
  if (hook.beat > note.meter.beatsPerBar) {
    const { beatNumber } = start;
    return beatNumber.bottom === 1 && beatNumber.top % hook.beat === 0;
  }
  return isWholeNumber(start.beatOfBar, hook.beat);
}

/** Where a note starts: its beat of the bar (0 in the pickup), its beat since the pickup (from 1), the strong beats then, and where beats count from. */
type NoteStart = {
  beatOfBar: Fraction;
  beatNumber: Fraction;
  strongBeats: number[];
  countStart: MeterStart;
};

function hookTimes(hook: BeatHook, note: NoteSpan, start: NoteStart): number[] {
  const startTime = secondsAt(note.stretch, note.before);
  if (hook.every === 'beat') return beatTimesInside(note, start.countStart.place);
  if (hook.every === 'note') return [startTime];
  return startsOnHook(hook, note, start) ? [startTime] : [];
}

function noteStartOf(thread: MusicThreadMemory, note: NoteSpan): NoteStart {
  const countStart = countStartOf(thread);
  const sinceStart = subtractFractions(note.before, countStart.place);
  const beatsSinceStart = divideFractions(sinceStart, note.meter.beatValue);
  return {
    beatOfBar: beatOfBar(note.before, countStart, note.meter),
    beatNumber: addFractions(beatsSinceStart, makeFraction(countStart.beatsBefore + 1, 1)),
    strongBeats: strongBeatsOf(thread),
    countStart,
  };
}

/** The actions this thread's beat hooks start while a note plays, earliest first. */
export function findHelperStarts(
  ctx: BlockCtx,
  thread: MusicThreadMemory,
  note: NoteSpan,
): HelperStart[] {
  if (thread.beatHooks.length === 0 || thread.pastHookedNote !== null) return [];
  const start = noteStartOf(thread, note);
  const starts: HelperStart[] = [];
  for (const hook of thread.beatHooks) {
    const stack = findActionStack(ctx, hook.action);
    if (stack === undefined) continue;
    const isInThread = hook.every !== 'beat';
    for (const time of hookTimes(hook, note, start)) {
      starts.push({ time, stack, isInThread });
    }
  }
  return starts.toSorted((first, second) => first.time - second.time);
}

// An on-every-beat helper reads its owner's notes.
function startBeatHelper(ctx: BlockCtx, stack: BlockId): void {
  const helper = ctx.startThread(stack, { helper: true });
  ctx.sharedMemory(musicMemory).beatHelperOwners[String(helper)] = {
    thread: ctx.thread.id,
    home: soundingStack(ctx),
  };
}

// The action plays during the note, so afterwards the thread's place in the music is as it was.
function* runDuringNote(ctx: BlockCtx, stack: BlockId, note: PlannedNote): MayPause<void> {
  const thread = ctx.memory(musicMemory);
  const { wholeNotesPlayed, stretch, swing } = thread;
  thread.pastHookedNote = subtractFractions(wholeNotesPlayed, note.wholeNotesBefore);
  // An action beside the short note of a swung pair starts with a short note too, so it doesn't run over.
  const isSecond = swing !== null && compareFractions(note.noteValue, swing.value) < 0;
  thread.swing = swing && { ...swing, isSecond };
  yield* ctx.runStack(stack);
  Object.assign(thread, { wholeNotesPlayed, stretch, swing, pastHookedNote: null });
}

/** Waits to the end of a note, starting each action at its exact time on the way. */
export function* waitThroughNote(ctx: BlockCtx, note: PlannedNote): MayPause<void> {
  for (const start of note.helperStarts) {
    yield* ctx.waitUntil(start.time);
    // These actions run on the note's own turtle, so they read and change this thread.
    if (start.isInThread) yield* runDuringNote(ctx, start.stack, note);
    else startBeatHelper(ctx, start.stack);
  }
  yield* ctx.waitUntil(note.end);
}
