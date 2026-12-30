import { fractionToText } from '@rbs/plugin-api';
import type { HitBooking, NoteBooking } from '../sound/services';
import { heardNote } from './heard-note';
import type { PlannedNote } from './memory';
import { notationFields } from './note-notation';
import type { Player } from './player';
import type { NotePlayed } from './services';
import { threadMixVolume } from './stack-sound';

// One channel per thread and instrument, so one thread's sound never changes another's.
function channelOf(player: Player, instrument: string): string {
  return `${String(player.ctx.thread.id)}/${instrument}`;
}

// Only in a stack the Mixer turned down, so every other booking stays as it was.
function mixFields(player: Player): { mixVolume?: number } {
  const mixVolume = threadMixVolume(player.ctx);
  return mixVolume === undefined ? {} : { mixVolume };
}

function pitchBooking(
  player: Player,
  note: PlannedNote,
  hz: number,
  part: { at: number; length: number },
): NoteBooking {
  const booking: NoteBooking = {
    channel: channelOf(player, note.instrument),
    instrument: note.instrument,
    hz,
    at: part.at,
    length: part.length,
    volume: note.volume,
    ...mixFields(player),
  };
  if (note.pan !== 0) booking.pan = note.pan;
  // A neighbour note's three parts don't ramp; only a plain note swells over its length.
  if (note.endVolume !== null && note.neighbour === null) booking.endVolume = note.endVolume;
  if (note.vibrato !== null) booking.vibrato = note.vibrato;
  if (note.effects.length > 0) booking.effects = note.effects;
  if (note.partials.length > 0) booking.partials = note.partials;
  if (note.glide !== null) {
    booking.glide = { fromHz: hz * note.glide.fromRatio, seconds: note.glide.seconds };
  }
  return booking;
}

function bookPitches(
  player: Player,
  note: PlannedNote,
  hzs: readonly number[],
  part: { at: number; length: number },
) {
  for (const hz of hzs) player.sound.play(pitchBooking(player, note, hz, part));
}

// A pitch the notes after hold on sounds until the last of them ends.
function heldLength(note: PlannedNote, hz: number, notesAfter: readonly PlannedNote[]): number {
  let last = note;
  for (const next of notesAfter) {
    if (!next.heldPitches.includes(hz)) break;
    last = next;
  }
  return last.start - note.start + last.soundLength;
}

// A neighbour note is one note that sounds as three parts; staccato and slur don't change them.
function bookPitchParts(
  player: Player,
  note: PlannedNote,
  notesAfter: readonly PlannedNote[],
): void {
  const hzs = note.pitches.map((pitch) => pitch.hz).filter((hz) => !note.heldPitches.includes(hz));
  const neighbour = note.neighbour;
  if (neighbour === null) {
    for (const hz of hzs) {
      const length = heldLength(note, hz, notesAfter);
      bookPitches(player, note, [hz], { at: note.start, length });
    }
    return;
  }
  const part = neighbour.seconds;
  const neighbourHzs = neighbour.pitches.map((pitch) => pitch.hz);
  bookPitches(player, note, hzs, { at: note.start, length: part });
  bookPitches(player, note, neighbourHzs, { at: note.start + part, length: part });
  bookPitches(player, note, hzs, {
    at: note.start + 2 * part,
    length: note.end - note.start - 2 * part,
  });
}

/** Books every pitch and drum of a planned note with the sound service, unless the stack is silent.
 * Inside a tie, `notesAfter` are the notes that follow it, which may hold its pitches on. */
export function bookSounds(
  player: Player,
  note: PlannedNote,
  notesAfter: readonly PlannedNote[],
  isSilent: boolean,
): void {
  if (isSilent) return;
  bookPitchParts(player, note, notesAfter);
  for (const { drum } of note.drums) {
    const hit: HitBooking = {
      channel: channelOf(player, drum),
      instrument: drum,
      at: note.start,
      length: note.soundLength,
      volume: note.drumVolumes[drum] ?? note.volume,
      ...mixFields(player),
    };
    if (note.pan !== 0) hit.pan = note.pan;
    player.sound.hit(hit);
  }
}

// Only inside a transpose, set-octave or the like: the semitones a pitch written at the note block sounds above
// how it is written, and the same for each pitch's own block, so the Live score can write a pitch that sounds as chosen.
function shiftFields(note: PlannedNote) {
  const pitchShifts = note.pitches.map((pitch) => pitch.shift);
  return {
    ...(note.shift === 0 ? {} : { noteShift: note.shift }),
    ...(pitchShifts.every((shift) => shift === 0) ? {} : { pitchShifts }),
  };
}

// Only when the project's groove moved the sound: when it is heard, and the volume before the human touch, for sheet music.
function grooveFields(note: PlannedNote, heard: PlannedNote) {
  if (heard === note) return {};
  return {
    heardStart: heard.start,
    heardLength: heard.end - heard.start,
    writtenVolume: note.volume,
  };
}

/** Tells everyone what played: the one record that tests and exporters read, and the note hearers if it sounds. `heard` is the note as it was booked. */
export function sendNotePlayed(
  player: Player,
  note: PlannedNote,
  heard: PlannedNote,
  isSilent: boolean,
): void {
  const played: NotePlayed = {
    thread: player.ctx.thread.id,
    pitches: note.pitches.map((pitch) => pitch.text),
    drums: note.drums.map(({ drum }) => drum),
    instrument: note.instrument,
    start: note.start,
    length: note.end - note.start,
    wholeNotesPlayed: fractionToText(note.wholeNotesBefore),
    noteValue: fractionToText(note.noteValue),
    ...notationFields(note.notation),
    block: note.block,
    pitchBlocks: note.pitches.map((pitch) => pitch.block),
    drumBlocks: note.drums.map(({ block }) => block),
    // How high each pitch really sounds, in the order of `pitches`, for the Live score's piano roll.
    hz: note.pitches.map((pitch) => pitch.hz),
    // Only inside a tie: the hertz of the pitches held on from the note before, so sheet music ties them.
    ...(note.heldPitches.length === 0 ? {} : { heldHz: note.heldPitches }),
    // Only for a note a tie joined: each pitch's block in every note joined, so the Live score can change them all.
    ...(note.tiedPitchBlocks.length === 0 ? {} : { tiedPitchBlocks: note.tiedPitchBlocks }),
    // Only inside a tie that holds a pitch: the blocks each pitch is held on from, so the Live score changes them too.
    ...(note.heldFromBlocks.length === 0 ? {} : { heldFromBlocks: note.heldFromBlocks }),
    ...shiftFields(note),
    ...grooveFields(note, heard),
    // Only in a muted or soloed-out stack, so exports leave out what isn't heard.
    ...(isSilent ? { isSilent: true } : {}),
  };
  player.send('music.notePlayed', played);
  const isSounding = note.pitches.length > 0 || note.drums.length > 0;
  if (isSounding) player.hearers.tell(player.ctx, heardNote(player, note, heard));
}
