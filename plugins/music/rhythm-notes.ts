import type { Fraction, MayPause } from '@rbs/plugin-api';
import { addPitch } from './add-pitch';
import musicMemory from './memory';
import { noteLength } from './note-length';
import { FIRST_PITCH } from './pitch-names';
import { emptyNote, playNote } from './play-note';
import type { Player } from './player';

// v3's rhythm blocks play without the note block, so their notes start no beat hook.
/** Plays `count` notes of one value on sol 4, or on the drum `set-drum` picked, as v3's rhythm and simple tuplet do. */
export function* playRhythmNotes(player: Player, count: number, value: Fraction): MayPause<void> {
  const thread = player.ctx.memory(musicMemory);
  const hooks = thread.beatHooks;
  thread.beatHooks = [];
  for (let played = 0; played < count; played++) {
    const built = { ...emptyNote(noteLength(thread, value)), beforeSwing: value };
    addPitch(player.settings, thread, built, FIRST_PITCH);
    yield* playNote(player, built);
  }
  thread.beatHooks = hooks;
}
