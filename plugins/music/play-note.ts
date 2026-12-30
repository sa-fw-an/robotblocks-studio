import { makeFraction, subtractFractions } from '@rbs/plugin-api';
import type { BlockCtx, BlockId, Fraction, MayPause, Signal } from '@rbs/plugin-api';
import { waitThroughNote } from './beat-hooks';
import { bookSounds, sendNotePlayed } from './book-note';
import musicMemory from './memory';
import type { MusicThreadMemory, NoteBeingBuilt, NoteMoves, PlannedNote } from './memory';
import { groovedNotes } from './groove';
import { lengthBeforeSwing, noteLength } from './note-length';
import { arpeggioParts, isSkipped, silenced } from './note-parts';
import { planNote, planSecondsNote } from './note-plan';
import { semitoneFromHertz } from './pitch-hertz';
import type { Player } from './player';
import { A4_SETTING } from './settings';
import { isThreadSilent } from './stack-sound';

// A pitch or drum outside a note plays as a 1/4 note.
const LONE_NOTE_VALUE = makeFraction(1, 4);

/** A note of this value, played by this block, with nothing in it yet. */
export function emptyNote(value: Fraction, block: BlockId): NoteBeingBuilt {
  return {
    block,
    value,
    beforeSwing: value,
    pitches: [],
    drums: [],
    neighbours: [],
    arpeggio: [],
    firstPitch: null,
    firstWrittenPitch: null,
    namedPitches: [],
  };
}

/** An empty note of this value, made longer or shorter by the dots, tuplets and swing around it. */
export function startNote(
  thread: MusicThreadMemory,
  noteValue: Fraction,
  block: BlockId,
): NoteBeingBuilt {
  const beforeSwing = lengthBeforeSwing(thread, noteValue);
  return { ...emptyNote(noteLength(thread, beforeSwing), block), beforeSwing };
}

/** Runs a note Holder's mouth with `built` as the note being built, so the blocks inside add to it. */
export function* collectNote(ctx: BlockCtx, built: NoteBeingBuilt): MayPause<Signal | undefined> {
  const thread = ctx.memory(musicMemory);
  const outer = thread.building;
  thread.building = built;
  const signal = yield* ctx.runMouth('do');
  thread.building = outer;
  return signal;
}

// The Status tool reads what each thread sounds at this moment, and what it sounded right before this note.
function* soundThroughNote(player: Player, note: PlannedNote): MayPause<void> {
  const thread = player.ctx.memory(musicMemory);
  const a4 = player.settings.read(A4_SETTING);
  const semitones = note.pitches.map((pitch) => semitoneFromHertz(pitch.hz, a4));
  const last = thread.lastSounded;
  const before = last !== null && last.end === note.start ? last.semitones : [];
  thread.sounding = { semitones, since: note.start, before };
  yield* waitThroughNote(player.ctx, note);
  thread.sounding = null;
  thread.lastSounded = { semitones, end: note.end };
}

// Gives the moves made since the last note a number, and says when they happen.
function takeMoves(player: Player, start: number, end: number): NoteMoves {
  const thread = player.ctx.memory(musicMemory);
  thread.notesBuilt += 1;
  // A counted note never plays, so the moves made around it wait for the note that does.
  if (!thread.isCounting) player.hearers.tellBuilt(player.ctx, thread.notesBuilt);
  return { note: thread.notesBuilt, start, end };
}

// A beat hook's action runs once its note has moved the place on, so its notes go back to where they sound.
function atHookedNote(thread: MusicThreadMemory, note: PlannedNote): PlannedNote {
  if (thread.pastHookedNote === null) return note;
  const wholeNotesBefore = subtractFractions(note.wholeNotesBefore, thread.pastHookedNote);
  return { ...note, wholeNotesBefore };
}

// Inside a tie or tuplet, notes are only collected; it books them when its mouth ends.
function* playPlanned(player: Player, planned: PlannedNote): MayPause<void> {
  const thread = player.ctx.memory(musicMemory);
  if (thread.tied !== null) {
    thread.tied.push(planned);
    return;
  }
  const note = atHookedNote(thread, planned);
  // Read at each note, so a stack muted or soloed while it plays changes at once.
  const isSilent = isThreadSilent(player.ctx);
  const [heard = note] = groovedNotes(player, [note]);
  bookSounds(player, heard, [], isSilent);
  sendNotePlayed(player, note, heard, isSilent);
  // After the note hearers, so a turtle shows it plays where the note starts, before it books the note's moves.
  for (const moves of note.moves) player.hearers.tellTimes(player.ctx, moves);
  thread.lastNoteValue = note.noteValue;
  yield* soundThroughNote(player, note);
}

// A note with no pitch, like a rest, makes the pitch before the last one the same as the last one.
function rememberPitch(thread: MusicThreadMemory, built: NoteBeingBuilt): void {
  thread.pitchBeforeLast = thread.lastPitch;
  thread.lastPitch = built.firstPitch ?? thread.lastPitch;
  thread.lastHz = built.pitches[0]?.hz ?? thread.lastHz;
  thread.writtenBeforeLast = thread.lastWrittenPitch;
  thread.lastWrittenPitch = built.firstWrittenPitch ?? thread.lastWrittenPitch;
  if (built.namedPitches.length > 0) thread.lastNotePitches = built.namedPitches;
}

/** Books a built note at this thread's exact time, says it played, and waits until it ends. */
export function* playNote(player: Player, built: NoteBeingBuilt): MayPause<void> {
  const thread = player.ctx.memory(musicMemory);
  rememberPitch(thread, built);
  const parts = arpeggioParts(thread, built);
  for (const [index, chordPart] of parts.entries()) {
    const heard = isSkipped(thread) ? silenced(chordPart) : chordPart;
    const note = planNote(player, heard);
    // Each part of an arpeggio is as long as the first, so the moves inside share all of them.
    const movesEnd = note.start + (note.end - note.start) * parts.length;
    const moves = index === 0 ? [takeMoves(player, note.start, movesEnd)] : [];
    yield* playPlanned(player, { ...note, moves });
  }
}

/** Plays a built note for a number of seconds, as `note-seconds` does. */
export function* playSecondsNote(
  player: Player,
  built: NoteBeingBuilt,
  seconds: number,
): MayPause<void> {
  rememberPitch(player.ctx.memory(musicMemory), built);
  const note = planSecondsNote(player, built, seconds);
  const moves = [takeMoves(player, note.start, note.end)];
  yield* playPlanned(player, { ...note, moves });
}

/** Waits for a note value as a rest does, but says nothing played. Inside a tie, it is a rest. */
export function* waitNoteValue(player: Player, value: Fraction): MayPause<void> {
  const thread = player.ctx.memory(musicMemory);
  const note = planNote(player, emptyNote(value, player.ctx.block));
  if (thread.tied !== null) {
    thread.tied.push({ ...note, moves: [takeMoves(player, note.start, note.end)] });
    return;
  }
  yield* waitThroughNote(player.ctx, note);
}

/** Adds to the note this thread is building. Outside a note, it plays as a 1/4 note on its own. */
export function* addToNote(player: Player, add: (note: NoteBeingBuilt) => void): MayPause<void> {
  const thread = player.ctx.memory(musicMemory);
  if (thread.building !== null) {
    add(thread.building);
    return;
  }
  const lone = startNote(thread, LONE_NOTE_VALUE, player.ctx.block);
  add(lone);
  yield* playNote(player, lone);
}

/** Plays the notes a `tie` or `tuplet` collected: books them all, then says each played at its time. */
export function* playCollectedNotes(
  player: Player,
  collected: readonly PlannedNote[],
): MayPause<void> {
  const thread = player.ctx.memory(musicMemory);
  const notes = collected.map((note) => atHookedNote(thread, note));
  const isSilent = isThreadSilent(player.ctx);
  // Moves made after the last note happen as it ends. They are taken before an action a beat starts can add its own.
  const lastMoves = takeMoves(player, player.ctx.now(), player.ctx.now());
  const heardNotes = groovedNotes(player, notes);
  for (const [index, heard] of heardNotes.entries()) {
    bookSounds(player, heard, heardNotes.slice(index + 1), isSilent);
  }
  for (const [index, note] of notes.entries()) {
    yield* player.ctx.waitUntil(note.start);
    sendNotePlayed(player, note, heardNotes[index] ?? note, isThreadSilent(player.ctx));
    for (const moves of note.moves) player.hearers.tellTimes(player.ctx, moves);
    thread.lastNoteValue = note.noteValue;
    yield* soundThroughNote(player, note);
  }
  const end = player.ctx.now();
  player.hearers.tellTimes(player.ctx, { ...lastMoves, start: end, end });
}
