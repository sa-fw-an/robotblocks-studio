import type { TimeApi } from '@rbs/plugin-api';
import type { SoundService } from '../sound/services';
import type { LiveNote } from './live-score';

/** What a note on the score plays: its pitches (pitch staff or piano roll) or its drums (drum staff). */
export type NotePart = 'pitches' | 'drums';

const CHANNEL = 'live-score';
// A preview is quiet, and a pointed-at note is short, so sweeping the score stays calm (11 §6.4).
const VOLUME = 30;
const LONGEST_PREVIEW_SECONDS = 0.4;
// A bar starts this long after the click, so its first note is booked ahead of the sound clock.
const LEAD_SECONDS = 0.1;
// music's default instrument, for a note that didn't say its own.
const DEFAULT_INSTRUMENT = 'sound.electronic-synth';

function instrumentOf(note: LiveNote): string {
  return note.instrument === '' ? DEFAULT_INSTRUMENT : note.instrument;
}

// A pitch changed on the score has no hertz until the next Play, so it plays nothing.
function hertzOf(note: LiveNote): number[] {
  return note.pitches.flatMap((pitch) => (pitch.hz === undefined ? [] : [pitch.hz]));
}

/** Plays one note of the score now, short and quiet: its pitches or its drums. */
export function playNoteNow(sound: SoundService, note: LiveNote, part: NotePart): void {
  const length = Math.min(note.length, LONGEST_PREVIEW_SECONDS);
  if (part === 'drums') {
    for (const drum of note.drums) {
      sound.hitNow({ channel: CHANNEL, instrument: drum.instrument, length, volume: VOLUME });
    }
    return;
  }
  const instrument = instrumentOf(note);
  for (const hz of hertzOf(note)) {
    sound.playNow({ channel: CHANNEL, instrument, hz, length, volume: VOLUME });
  }
}

function bookNote(sound: SoundService, note: LiveNote, at: number): void {
  const { length } = note;
  const instrument = instrumentOf(note);
  for (const hz of hertzOf(note)) {
    sound.play({ channel: CHANNEL, instrument, hz, at, length, volume: VOLUME });
  }
  for (const drum of note.drums) {
    sound.hit({ channel: CHANNEL, instrument: drum.instrument, at, length, volume: VOLUME });
  }
}

/** Plays these notes once, each at its own time after the first, booked on the sound clock: a whole bar of one thread. */
export function playNotesInTime(
  sound: SoundService,
  time: Pick<TimeApi, 'now' | 'toClockTime'>,
  notes: readonly LiveNote[],
): void {
  const first = notes[0];
  if (first === undefined) return;
  const instruments = notes.flatMap((note) => [
    instrumentOf(note),
    ...note.drums.map((drum) => drum.instrument),
  ]);
  // Every instrument is ready first, so no booking has to wait for one to load.
  void sound.load([...new Set(instruments)]).then(() => {
    // Bookings take run times; this is the run time the sound clock is at now (07 §3.2).
    const runNow = time.now() - time.toClockTime(0);
    for (const note of notes) {
      bookNote(sound, note, runNow + LEAD_SECONDS + note.start - first.start);
    }
  });
}
