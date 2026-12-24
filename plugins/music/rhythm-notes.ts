import type { Fraction, MayPause } from '@rbs/plugin-api';
import { addPitch } from './add-pitch';
import musicMemory from './memory';
import { noteLength } from './note-length';
import { FIRST_PITCH } from './pitch-names';
import { emptyNote, playNote } from './play-note';
import type { Player } from './player';

// A count saved in a file may be past the slot's own limit, and an export would never finish a huge one.
const MOST_NOTES = 10_000;

// Rhythm blocks play without the note block, so their notes start no beat hook.
/** Plays `count` notes of one value on sol 4, or on the drum `set-drum` picked, for rhythm and simple tuplet. */
export function* playRhythmNotes(player: Player, count: number, value: Fraction): MayPause<void> {
  const thread = player.ctx.memory(musicMemory);
  const hooks = thread.beatHooks;
  thread.beatHooks = [];
  for (let played = 0; played < Math.min(count, MOST_NOTES); played++) {
    const built = { ...emptyNote(noteLength(thread, value), player.ctx.block), beforeSwing: value };
    addPitch(player, built, FIRST_PITCH);
    yield* playNote(player, built);
  }
  thread.beatHooks = hooks;
}
