import { addFractions } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import { findHelperStarts } from './beat-hooks';
import { secondsAt, secondsFor, stretchAt } from './beat-time';
import musicMemory from './memory';
import type { MusicThreadMemory, NoteBeingBuilt, PlannedNote } from './memory';
import type { Player } from './player';
import { instrumentOf, meterOf, tempoAt } from './thread-state';

// Sounds people can't hear are not played; the thread still keeps its timing (07 §8).
const LOWEST_HEARD_HZ = 20;
const HIGHEST_HEARD_HZ = 20_000;
const LOWEST_VOLUME = 0;
const HIGHEST_VOLUME = 100;

function soundLength(thread: MusicThreadMemory, bpm: number, noteSeconds: number): number {
  if (thread.staccato !== null) return Math.min(noteSeconds, secondsFor(thread.staccato, bpm));
  if (thread.slur !== null) return noteSeconds + secondsFor(thread.slur, bpm);
  return noteSeconds;
}

function vibratoOf(thread: MusicThreadMemory, bpm: number): PlannedNote['vibrato'] {
  if (thread.vibrato === null) return null;
  return { depth: thread.vibrato.intensity, rateHz: 1 / secondsFor(thread.vibrato.rate, bpm) };
}

// A crescendo makes each note louder (or softer) than the one before it (11 §5.5).
function takeVolume(thread: MusicThreadMemory): number {
  const volume = thread.volume;
  const next = volume + thread.crescendo;
  thread.volume = Math.min(Math.max(next, LOWEST_VOLUME), HIGHEST_VOLUME);
  return volume;
}

// Notes in a tie don't wait, so the next one starts where the last tied note ends.
function nextStartTime(player: Player, thread: MusicThreadMemory): number {
  return thread.tied?.at(-1)?.end ?? player.ctx.now();
}

function placeNote(player: Player, thread: MusicThreadMemory, noteValue: Fraction) {
  const startTime = nextStartTime(player, thread);
  const bpm = tempoAt(player.ctx, player.settings, thread, startTime);
  const stretch = stretchAt(thread, startTime, bpm);
  const before = thread.wholeNotesPlayed;
  const after = addFractions(before, noteValue);
  thread.wholeNotesPlayed = after;
  return { stretch, before, after, bpm };
}

/** Works out a built note's times and sounds at the thread's place in the music, and moves the place on. */
export function planNote(player: Player, built: NoteBeingBuilt): PlannedNote {
  const thread = player.ctx.memory(musicMemory);
  const { stretch, before, after, bpm } = placeNote(player, thread, built.value);
  const start = secondsAt(stretch, before);
  const end = secondsAt(stretch, after);
  const { beatValue } = meterOf(player.settings, thread);
  return {
    pitches: built.pitches.filter(({ hz }) => hz >= LOWEST_HEARD_HZ && hz <= HIGHEST_HEARD_HZ),
    drums: built.drums,
    instrument: instrumentOf(player.settings, thread),
    volume: takeVolume(thread),
    drumVolumes: { ...thread.drumVolumes },
    vibrato: vibratoOf(thread, bpm),
    start,
    end,
    soundLength: soundLength(thread, bpm, end - start),
    wholeNotesBefore: before,
    noteValue: built.value,
    helperStarts: findHelperStarts(player.ctx, thread, { stretch, before, after, beatValue }),
  };
}
