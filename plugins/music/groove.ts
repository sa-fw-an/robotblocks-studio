import { addFractions } from '@rbs/plugin-api';
import type { ThreadId } from '@rbs/plugin-api';
import musicMemory from './memory';
import type { PlannedNote } from './memory';
import type { Player, SettingsReader } from './player';
import type { Groove } from './services';
import { HUMAN_TOUCH_SETTING, SWING_SETTING } from './settings';
import { swingDelay } from './swing-grid';
import { fitSounds } from './tuplet-fit';

const FULL_TOUCH = 100;
// Two sounds this close are heard as one, so notes of two stacks still sound together.
const LATEST_SECONDS = 0.02;
// A short note is less late, so quick notes keep their order.
const LATEST_PART_OF_NOTE = 1 / 8;
// The part of its volume a note may gain or lose, up to 2 decibels.
const VOLUME_CHANGE = 0.2;
const LOUDEST_VOLUME = 100;
const MICROSECONDS = 1_000_000;
// Odd and large, so the numbers of two threads land far apart.
const THREAD_STEP = 0x9e3779b1;
const VOLUME_STEP = 0x6d2b79f5;

/** The groove saved in the project. */
export function savedGroove(settings: SettingsReader): Groove {
  return { swing: settings.read(SWING_SETTING), humanTouch: settings.read(HUMAN_TOUCH_SETTING) };
}

// A slider being dragged counts before it is saved.
function grooveNow({ ctx, settings }: Player): Groove {
  return ctx.sharedMemory(musicMemory).draggedGroove ?? savedGroove(settings);
}

// Mulberry32's mixing: seeds that are close give numbers from 0 to 1 that are not.
function scatter(seed: number): number {
  let mixed = Math.imul(seed ^ (seed >>> 15), seed | 1);
  mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
  return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
}

// Made from the thread and the note's time, not `ctx.random()`, which would change what the random blocks give.
function touchOf(thread: ThreadId, note: PlannedNote, humanTouch: number) {
  const seed = Math.imul(thread, THREAD_STEP) + Math.round(note.start * MICROSECONDS);
  const amount = humanTouch / FULL_TOUCH;
  const latest = Math.min(LATEST_SECONDS, (note.end - note.start) * LATEST_PART_OF_NOTE);
  return {
    late: amount * scatter(seed) * latest,
    loudness: 1 + amount * VOLUME_CHANGE * (2 * scatter(seed + VOLUME_STEP) - 1),
  };
}

function touchedVolumes(note: PlannedNote, loudness: number) {
  const touched = (volume: number) => Math.min(volume * loudness, LOUDEST_VOLUME);
  return {
    volume: touched(note.volume),
    endVolume: note.endVolume === null ? null : touched(note.endVolume),
    drumVolumes: Object.fromEntries(
      Object.entries(note.drumVolumes).map(([drum, volume]) => [drum, touched(volume)]),
    ),
  };
}

function grooved(thread: ThreadId, note: PlannedNote, groove: Groove): PlannedNote {
  const placeAfter = addFractions(note.wholeNotesBefore, note.noteValue);
  const { late, loudness } = touchOf(thread, note, groove.humanTouch);
  const start = note.start + swingDelay(note, note.wholeNotesBefore, groove.swing) + late;
  const end = note.end + swingDelay(note, placeAfter, groove.swing);
  return {
    ...note,
    ...touchedVolumes(note, loudness),
    ...fitSounds(note, end - start),
    start,
    end,
  };
}

/** The notes as they sound: moved and made louder or softer by the project's groove. Without one, the same notes. */
export function groovedNotes(player: Player, notes: readonly PlannedNote[]): PlannedNote[] {
  const groove = grooveNow(player);
  if (groove.swing === 0 && groove.humanTouch === 0) return [...notes];
  return notes.map((note) => grooved(player.ctx.thread.id, note, groove));
}
