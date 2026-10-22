import { makeFraction } from '@rbs/plugin-api';
import type { BlockCtx, Fraction, MayPause, Signal } from '@rbs/plugin-api';
import { waitThroughNote } from './beat-hooks';
import { bookSounds, sendNotePlayed } from './book-note';
import musicMemory from './memory';
import type { MusicThreadMemory, NoteBeingBuilt, PlannedNote } from './memory';
import { lengthBeforeSwing, noteLength } from './note-length';
import { arpeggioParts, isSkipped, silenced } from './note-parts';
import { planNote, planSecondsNote } from './note-plan';
import type { Player } from './player';
import { joinTiedNotes } from './tie-join';

// A pitch or drum outside a note plays as a 1/4 note (11 §9).
const LONE_NOTE_VALUE = makeFraction(1, 4);

/** A note of this value with nothing in it yet. */
export function emptyNote(value: Fraction): NoteBeingBuilt {
  return { value, beforeSwing: value, pitches: [], drums: [], neighbours: [], arpeggio: [] };
}

/** An empty note of this value, made longer or shorter by the dots, tuplets and swing around it. */
export function startNote(thread: MusicThreadMemory, noteValue: Fraction): NoteBeingBuilt {
  const beforeSwing = lengthBeforeSwing(thread, noteValue);
  return { ...emptyNote(noteLength(thread, beforeSwing)), beforeSwing };
}

/** Runs a note Holder's mouth with `built` as the note being built, so the blocks inside add to it (11 §5.5). */
export function* collectNote(ctx: BlockCtx, built: NoteBeingBuilt): MayPause<Signal | undefined> {
  const thread = ctx.memory(musicMemory);
  const outer = thread.building;
  thread.building = built;
  const signal = yield* ctx.runMouth('do');
  thread.building = outer;
  return signal;
}

// Inside a tie, notes are only collected; the tie books them when its mouth ends.
function* playPlanned(player: Player, note: PlannedNote): MayPause<void> {
  const thread = player.ctx.memory(musicMemory);
  if (thread.tied !== null) {
    thread.tied.push(note);
    return;
  }
  bookSounds(player, note);
  sendNotePlayed(player, note);
  thread.lastNoteValue = note.noteValue;
  yield* waitThroughNote(player.ctx, note);
}

/** Books a built note at this thread's exact time, says it played, and waits until it ends (11 §5.5). */
export function* playNote(player: Player, built: NoteBeingBuilt): MayPause<void> {
  const thread = player.ctx.memory(musicMemory);
  for (let copy = 0; copy < thread.copies; copy++) {
    for (const chordPart of arpeggioParts(thread, built)) {
      const heard = isSkipped(thread) ? silenced(chordPart) : chordPart;
      yield* playPlanned(player, planNote(player, heard));
    }
  }
}

/** Plays a built note for a number of seconds, as `note-seconds` does. */
export function* playSecondsNote(
  player: Player,
  built: NoteBeingBuilt,
  seconds: number,
): MayPause<void> {
  yield* playPlanned(player, planSecondsNote(player, built, seconds));
}

/** Waits for a note value as a rest does, but says nothing played. Inside a tie, it is a rest. */
export function* waitNoteValue(player: Player, value: Fraction): MayPause<void> {
  const thread = player.ctx.memory(musicMemory);
  const note = planNote(player, emptyNote(value));
  if (thread.tied !== null) {
    thread.tied.push(note);
    return;
  }
  yield* waitThroughNote(player.ctx, note);
}

/** Adds to the note this thread is building. Outside a note, it plays as a 1/4 note on its own (11 §9). */
export function* addToNote(player: Player, add: (note: NoteBeingBuilt) => void): MayPause<void> {
  const thread = player.ctx.memory(musicMemory);
  if (thread.building !== null) {
    add(thread.building);
    return;
  }
  const lone = startNote(thread, LONE_NOTE_VALUE);
  add(lone);
  yield* playNote(player, lone);
}

/** Plays the notes a `tie` collected, joining back-to-back notes that sound the same. */
export function* playTiedNotes(player: Player, tied: readonly PlannedNote[]): MayPause<void> {
  const joined = joinTiedNotes(tied);
  for (const note of joined) bookSounds(player, note);
  for (const note of joined) {
    yield* player.ctx.waitUntil(note.start);
    sendNotePlayed(player, note);
    player.ctx.memory(musicMemory).lastNoteValue = note.noteValue;
    yield* waitThroughNote(player.ctx, note);
  }
}
