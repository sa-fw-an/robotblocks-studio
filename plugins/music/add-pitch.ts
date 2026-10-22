import type { SettingsApi } from '@rbs/plugin-api';
import type { MusicThreadMemory, NoteBeingBuilt } from './memory';
import { hertzOf, semitoneOf } from './pitch-hertz';
import type { Tuning } from './pitch-hertz';
import { pitchToText } from './pitch-names';
import type { PitchValue } from './pitch-names';
import { shiftPitch, stepPitch } from './pitch-moves';
import { HERTZ_SYMBOL } from './pitch-value';
import { tuningOf } from './thread-state';

function hertzText(hz: number): string {
  return `${String(hz)} ${HERTZ_SYMBOL}`;
}

// Inside the drums plugin's `set-drum`, every pitch plays that drum instead (11 §5.6).
function addSound(thread: MusicThreadMemory, note: NoteBeingBuilt, hz: number, text: string) {
  if (thread.drumForPitches !== null) {
    note.drums.push(thread.drumForPitches);
    return;
  }
  note.pitches.push({ hz, text });
  for (const harmonic of thread.harmonics) {
    const harmonicHz = hz * (harmonic + 1);
    note.pitches.push({ hz: harmonicHz, text: hertzText(harmonicHz) });
  }
}

// Inside `neighbour`, each pitch also has the pitch a few scale steps away, for the note's middle part.
function addNeighbour(
  thread: MusicThreadMemory,
  note: NoteBeingBuilt,
  pitch: PitchValue,
  tuning: Tuning,
) {
  if (thread.neighbour === null || thread.drumForPitches !== null) return;
  const neighbour = stepPitch(pitch, thread.neighbour.steps, tuning);
  const semitone = semitoneOf(neighbour, tuning);
  if (semitone === undefined) return;
  note.neighbours.push({ hz: hertzOf(semitone, tuning.a4), text: pitchToText(neighbour) });
}

function addNamedPitch(
  thread: MusicThreadMemory,
  note: NoteBeingBuilt,
  pitch: PitchValue,
  tuning: Tuning,
) {
  const semitone = semitoneOf(pitch, tuning);
  if (semitone === undefined) return;
  addSound(thread, note, hertzOf(semitone, tuning.a4), pitchToText(pitch));
  addNeighbour(thread, note, pitch, tuning);
}

/** Adds a pitch to a note, moved by the sharps and flats around it, plus a pitch for each scalar interval. */
export function addPitch(
  settings: SettingsApi,
  thread: MusicThreadMemory,
  note: NoteBeingBuilt,
  pitch: PitchValue,
): void {
  const tuning = tuningOf(settings, thread);
  const shifted = shiftPitch(pitch, thread.accidental, tuning);
  thread.lastPitch = shifted;
  addNamedPitch(thread, note, shifted, tuning);
  for (const steps of thread.intervals) {
    addNamedPitch(thread, note, stepPitch(shifted, steps, tuning), tuning);
  }
}

/** Adds a pitch given in hertz, as the `hertz` block does. */
export function addHertz(thread: MusicThreadMemory, note: NoteBeingBuilt, hz: number): void {
  addSound(thread, note, hz, hertzText(hz));
}
