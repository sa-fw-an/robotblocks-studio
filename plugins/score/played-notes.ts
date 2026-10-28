import { isPlainObject, readFraction } from '@rbs/plugin-api';
import type { Booking, Fraction, HeadlessRender, PlainValue, SentMessage } from '@rbs/plugin-api';
import type { SoundBookings } from '../sound/services';
import { readChange } from './played-changes';
import type { PlayedChange } from './played-changes';

/** One pitch as music named it, like `sol 4` or `B♭ 3`, with the hertz it sounded at when known. */
export type PlayedPitch = { text: string; hz: number | undefined };

/** One note a thread played: where it starts and how long it is, in whole notes. */
export type PlayedNote = {
  pitches: PlayedPitch[];
  drums: string[];
  start: Fraction;
  value: Fraction;
  // What the thread changed since its note before: key, meter or tempo.
  change?: PlayedChange;
};

/** Everything one thread played, in order. */
export type PlayedThread = { thread: number; stack: string; name: string; notes: PlayedNote[] };

// What the music plugin sends as `music.notePlayed` (plugins/music/README.md).
type NotePlayed = {
  thread: number;
  pitches: string[];
  drums: string[];
  start: number;
  wholeNotesPlayed: string;
  noteValue: string;
};

// A note's sounds are booked at the same run time as its message's `start`, one per pitch, in order.
function soundingKey(thread: number, at: number): string {
  return `${String(thread)}@${at.toFixed(9)}`;
}

function hertzByNote(bookings: readonly Booking[]): Map<string, number[]> {
  const found = new Map<string, number[]>();
  for (const booking of bookings) {
    if (booking.name !== 'sound.note') continue;
    // The sound plugin records exactly SoundBookings['sound.note'] under this name (07 §13.2).
    const note = booking.data as SoundBookings['sound.note'];
    const key = soundingKey(Number(note.channel.split('/')[0]), note.at);
    found.set(key, [...(found.get(key) ?? []), note.hz]);
  }
  return found;
}

function readNote(played: NotePlayed, hertz: Map<string, number[]>): PlayedNote {
  const sounded = hertz.get(soundingKey(played.thread, played.start)) ?? [];
  return {
    pitches: played.pitches.map((text, index) => ({ text, hz: sounded[index] })),
    drums: played.drums,
    start: readFraction(played.wholeNotesPlayed) ?? { top: 0, bottom: 1 },
    value: readFraction(played.noteValue) ?? { top: 0, bottom: 1 },
  };
}

// Messages come from other plugins and the engine, so each field is checked before it is used.
function textIn(data: PlainValue, field: string): string {
  const value = isPlainObject(data) ? data[field] : undefined;
  return typeof value === 'string' ? value : '';
}

function textListIn(data: PlainValue, field: string): string[] {
  const value = isPlainObject(data) ? data[field] : undefined;
  if (!Array.isArray(value)) return [];
  return value.filter((item) => typeof item === 'string');
}

// Undefined when a field is missing or of the wrong type, so the message is skipped.
function readNotePlayed(data: PlainValue): NotePlayed | undefined {
  if (!isPlainObject(data)) return undefined;
  const { thread, start, wholeNotesPlayed, noteValue } = data;
  if (typeof thread !== 'number' || typeof start !== 'number') return undefined;
  if (typeof wholeNotesPlayed !== 'string' || typeof noteValue !== 'string') return undefined;
  const pitches = textListIn(data, 'pitches');
  return { thread, start, wholeNotesPlayed, noteValue, pitches, drums: textListIn(data, 'drums') };
}

// Thread ids count up from 1 in the order threads start, one `run.threadStarted` each (06 §5).
function startedThreads(messages: readonly SentMessage[]): PlayedThread[] {
  return messages
    .filter((message) => message.name === 'run.threadStarted')
    .map((message, index) => {
      const { data } = message;
      return {
        thread: index + 1,
        stack: textIn(data, 'stack'),
        name: textIn(data, 'name'),
        notes: [],
      };
    });
}

/** Every thread that played at least one note, with its notes, from a headless render. */
export function readPlayedThreads(render: HeadlessRender): PlayedThread[] {
  const threads = startedThreads(render.messages);
  const hertz = hertzByNote(render.bookings);
  // Each thread's changes wait for its next note, which is where sheet music writes them.
  const waiting = new Map<number, PlayedChange>();
  for (const message of render.messages) {
    const changed = readChange(message);
    if (changed !== undefined) {
      waiting.set(changed.thread, { ...waiting.get(changed.thread), ...changed.change });
    }
    const played = message.name === 'music.notePlayed' ? readNotePlayed(message.data) : undefined;
    if (played === undefined) continue;
    const change = waiting.get(played.thread);
    waiting.delete(played.thread);
    const note = readNote(played, hertz);
    threads[played.thread - 1]?.notes.push(change === undefined ? note : { ...note, change });
  }
  return threads.filter((thread) => thread.notes.length > 0);
}
