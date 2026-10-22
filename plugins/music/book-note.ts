import { fractionToText } from '@rbs/plugin-api';
import type { HitBooking, NoteBooking } from '../sound/services';
import type { PlannedNote } from './memory';
import type { Player } from './player';

// One channel per thread and instrument, so one thread's sound never changes another's (07 §9.1).
function channelOf(player: Player, instrument: string): string {
  return `${String(player.ctx.thread.id)}/${instrument}`;
}

function pitchBooking(player: Player, note: PlannedNote, hz: number): NoteBooking {
  const booking: NoteBooking = {
    channel: channelOf(player, note.instrument),
    instrument: note.instrument,
    hz,
    at: note.start,
    length: note.soundLength,
    volume: note.volume,
  };
  if (note.pan !== 0) booking.pan = note.pan;
  if (note.vibrato !== null) booking.vibrato = note.vibrato;
  if (note.effects.length > 0) booking.effects = note.effects;
  if (note.glide !== null) {
    booking.glide = { fromHz: hz * note.glide.fromRatio, seconds: note.glide.seconds };
  }
  return booking;
}

/** Books every pitch and drum of a planned note with the sound service, at the note's exact start (07 §4). */
export function bookSounds(player: Player, note: PlannedNote): void {
  for (const pitch of note.pitches) player.sound.play(pitchBooking(player, note, pitch.hz));
  for (const drum of note.drums) {
    const hit: HitBooking = {
      channel: channelOf(player, drum),
      instrument: drum,
      at: note.start,
      length: note.soundLength,
      volume: note.drumVolumes[drum] ?? note.volume,
    };
    if (note.pan !== 0) hit.pan = note.pan;
    player.sound.hit(hit);
  }
}

/** Tells everyone what played: the one record that tests and exporters read (07 §9.2). */
export function sendNotePlayed(player: Player, note: PlannedNote): void {
  player.send('music.notePlayed', {
    thread: player.ctx.thread.id,
    pitches: note.pitches.map((pitch) => pitch.text),
    drums: note.drums,
    instrument: note.instrument,
    start: note.start,
    length: note.end - note.start,
    wholeNotesPlayed: fractionToText(note.wholeNotesBefore),
    noteValue: fractionToText(note.noteValue),
  });
}
