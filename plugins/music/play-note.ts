import { makeFraction, multiplyFractions } from '@rbs/plugin-api';
import type { Fraction, MayPause } from '@rbs/plugin-api';
import { waitThroughNote } from './beat-hooks';
import { bookSounds, sendNotePlayed } from './book-note';
import musicMemory from './memory';
import type { MusicThreadMemory, NoteBeingBuilt, PlannedNote } from './memory';
import { planNote } from './note-plan';
import type { Player } from './player';
import { joinTiedNotes } from './tie-join';

// A pitch or drum outside a note plays as a 1/4 note (11 §9).
const LONE_NOTE_VALUE = makeFraction(1, 4);

/** An empty note of this value, made longer or shorter by the dots around it. */
export function startNote(thread: MusicThreadMemory, noteValue: Fraction): NoteBeingBuilt {
  return { value: multiplyFractions(noteValue, thread.lengthFactor), pitches: [], drums: [] };
}

/** Books a built note at this thread's exact time, says it played, and waits until it ends (11 §5.5). */
export function* playNote(player: Player, built: NoteBeingBuilt): MayPause<void> {
  const thread = player.ctx.memory(musicMemory);
  const note = planNote(player, built);
  if (thread.tied !== null) {
    thread.tied.push(note);
    return;
  }
  bookSounds(player, note);
  sendNotePlayed(player, note);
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
    yield* waitThroughNote(player.ctx, note);
  }
}
