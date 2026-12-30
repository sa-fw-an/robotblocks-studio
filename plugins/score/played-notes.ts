import { addFractions, isList, isPlainObject, readFraction } from '@rbs/plugin-api';
import type {
  Booking,
  Fraction,
  HeadlessRender,
  PlainValue,
  Project,
  SentMessage,
} from '@rbs/plugin-api';
import type { NotePlayed, ReceivedNotePlayed } from '../music/services';
import type { SoundBookings } from '../sound/services';
import type { HairpinKind, NoteSource } from './services';
import { findLyrics } from './lyrics';
import type { LyricsOf } from './lyrics';
import { readChange } from './played-changes';
import type { PlayedChange } from './played-changes';
import { makeWaitCounter } from './waits';

/** One pitch as music named it, like `sol 4` or `B♭ 3`, with the hertz it sounded at when known,
 * and whether a tie held it on from the note before instead of striking it again. */
export type PlayedPitch = { text: string; hz: number | undefined; isHeld: boolean };

/** One note a thread played: where it starts and how long it is, in whole notes and in seconds of run time, and its markings. */
export type PlayedNote = {
  pitches: PlayedPitch[];
  drums: string[];
  start: Fraction;
  value: Fraction;
  at: number;
  seconds: number;
  articulation?: 'staccato' | 'slur';
  hairpin?: HairpinKind;
  isAccented: boolean;
  // The volume its first booked sound played at, 0 to 100, when known.
  volume?: number;
  // The words sung on it, a line for each verse, when it has any.
  lyrics?: string[];
  // What the thread changed since its note before: key, meter or tempo.
  change?: PlayedChange;
  // Only for the Live score: the time and blocks of what it heard.
  source?: NoteSource;
};

/** Everything one thread played, in order, and the run time it started at. */
export type PlayedThread = {
  thread: number;
  stack: string;
  name: string;
  startedAt: number;
  notes: PlayedNote[];
};

/** What the score reads of a `music.notePlayed` message. */
export type ReadNote = Pick<
  NotePlayed,
  | 'thread'
  | 'pitches'
  | 'drums'
  | 'start'
  | 'length'
  | 'wholeNotesPlayed'
  | 'noteValue'
  | 'articulation'
  | 'hairpin'
  | 'hz'
  | 'heardStart'
  | 'writtenVolume'
> & {
  isAccented: boolean;
  heldHz: number[];
  // The note block, and the block of its first pitch in every note a tie joined, earlier first.
  blocks: string[];
  // A note of a muted or soloed-out stack, which exports leave out.
  isSilent: boolean;
};

// A note's sounds are booked at its message's `start`, or at `heardStart` when it has one.
function soundingKey(thread: number, at: number): string {
  return `${String(thread)}@${at.toFixed(9)}`;
}

// The volume of the first sound each note books. A pitch a tie holds on is not booked again, so hertz come from the message.
function volumeByNote(bookings: readonly Booking[]): Map<string, number> {
  const found = new Map<string, number>();
  for (const booking of bookings) {
    if (booking.name !== 'sound.note') continue;
    // The sound plugin records exactly SoundBookings['sound.note'] under this name.
    const note = booking.data as SoundBookings['sound.note'];
    const key = soundingKey(Number(note.channel.split('/')[0]), note.at);
    if (!found.has(key)) found.set(key, note.volume);
  }
  return found;
}

function readNote(played: ReadNote, volumes: Map<string, number>, lyricsOf: LyricsOf): PlayedNote {
  const lyrics = lyricsOf(played.blocks);
  const { articulation, hairpin, isAccented } = played;
  const booked = volumes.get(soundingKey(played.thread, played.heardStart ?? played.start));
  const volume = booked === undefined ? undefined : (played.writtenVolume ?? booked);
  return {
    pitches: played.pitches.map((text, index) => {
      const hz = played.hz[index];
      return { text, hz, isHeld: hz !== undefined && played.heldHz.includes(hz) };
    }),
    drums: played.drums,
    start: readFraction(played.wholeNotesPlayed) ?? { top: 0, bottom: 1 },
    value: readFraction(played.noteValue) ?? { top: 0, bottom: 1 },
    at: played.start,
    seconds: played.length,
    isAccented,
    ...(articulation === undefined ? {} : { articulation }),
    ...(hairpin === undefined ? {} : { hairpin }),
    ...(volume === undefined ? {} : { volume }),
    ...(lyrics.length === 0 ? {} : { lyrics }),
  };
}

/** A text field of a message, or empty. Messages come from other plugins and the engine, so each field is checked before it is used. */
export function textIn(data: PlainValue, field: string): string {
  const value = isPlainObject(data) ? data[field] : undefined;
  return typeof value === 'string' ? value : '';
}

function choiceIn<Choice extends string>(
  data: ReceivedNotePlayed,
  field: keyof NotePlayed,
  choices: readonly Choice[],
): Choice | undefined {
  const value = data[field];
  return choices.find((choice) => choice === value);
}

// Only for sheet music, and only on notes that have them (plugins/music/README.md).
function readMarkings(data: ReceivedNotePlayed) {
  const articulation = choiceIn(data, 'articulation', ['staccato', 'slur'] as const);
  const hairpin = choiceIn(data, 'hairpin', ['crescendo', 'decrescendo'] as const);
  return {
    isAccented: data.isAccented === true,
    ...(articulation === undefined ? {} : { articulation }),
    ...(hairpin === undefined ? {} : { hairpin }),
  };
}

function readGroove({ heardStart, writtenVolume }: ReceivedNotePlayed) {
  if (typeof heardStart !== 'number' || typeof writtenVolume !== 'number') return {};
  return { heardStart, writtenVolume };
}

function textsIn(value: PlainValue | undefined): string[] {
  return Array.isArray(value) ? value.filter((item) => typeof item === 'string') : [];
}

function numbersIn(value: PlainValue | undefined): number[] {
  return Array.isArray(value) ? value.filter((item) => typeof item === 'number') : [];
}

// The first pitch's block in each note a tie joined, then the note block itself.
function blocksOf(data: ReceivedNotePlayed): string[] {
  const { block, tiedPitchBlocks } = data;
  const firstPitch = isList(tiedPitchBlocks) ? tiedPitchBlocks[0] : undefined;
  const tied = isList(firstPitch) ? firstPitch : [];
  return [...tied, block].filter((each) => typeof each === 'string');
}

/** The fields of a `music.notePlayed` message. Undefined when one is missing or of the wrong type, so the message is skipped. */
export function readNotePlayed(data: PlainValue): ReadNote | undefined {
  if (!isPlainObject(data)) return undefined;
  const received: ReceivedNotePlayed = data;
  const { thread, start, length, wholeNotesPlayed, noteValue } = received;
  if (typeof thread !== 'number' || typeof start !== 'number') return undefined;
  if (typeof length !== 'number') return undefined;
  if (typeof wholeNotesPlayed !== 'string' || typeof noteValue !== 'string') return undefined;
  return {
    thread,
    start,
    length,
    wholeNotesPlayed,
    noteValue,
    pitches: textsIn(received.pitches),
    drums: textsIn(received.drums),
    hz: numbersIn(received.hz),
    heldHz: numbersIn(received.heldHz),
    blocks: blocksOf(received),
    isSilent: received.isSilent === true,
    ...readMarkings(received),
    ...readGroove(received),
  };
}

// Thread ids count up from 1 in the order threads start, one `run.threadStarted` each.
function startedThreads(messages: readonly SentMessage[]): PlayedThread[] {
  return messages
    .filter((message) => message.name === 'run.threadStarted')
    .map((message, index) => {
      const { data } = message;
      return {
        thread: index + 1,
        stack: textIn(data, 'stack'),
        name: textIn(data, 'name'),
        startedAt: message.runTime ?? 0,
        notes: [],
      };
    });
}

// A note whose length is only in seconds has no value sheet music can write.
/** The notes sheet music can write. What a left-out note changed waits for the next note. */
export function notesWithLength(notes: readonly PlayedNote[]): PlayedNote[] {
  const kept: PlayedNote[] = [];
  let waiting: PlayedChange = {};
  for (const note of notes) {
    const change = { ...waiting, ...note.change };
    waiting = note.value.top === 0 ? change : {};
    if (note.value.top === 0) continue;
    kept.push(Object.keys(change).length === 0 ? note : { ...note, change });
  }
  return kept;
}

/** Every thread that played at least one note, with its notes, from a headless render or the messages of a live run of this project. */
export function readPlayedThreads(
  render: Pick<HeadlessRender, 'bookings' | 'messages'>,
  project: Project,
): PlayedThread[] {
  const lyricsOf = findLyrics(project);
  const threads = startedThreads(render.messages);
  const waitCounters = threads.map((thread) => makeWaitCounter(project, thread.startedAt));
  const volumes = volumeByNote(render.bookings);
  // Each thread's changes wait for its next note, which is where sheet music writes them.
  const waiting = new Map<number, PlayedChange>();
  for (const message of render.messages) {
    const changed = readChange(message);
    if (changed !== undefined) {
      waiting.set(changed.thread, { ...waiting.get(changed.thread), ...changed.change });
    }
    const played = message.name === 'music.notePlayed' ? readNotePlayed(message.data) : undefined;
    if (played === undefined) continue;
    const written = readNote(played, volumes, lyricsOf);
    const waited = waitCounters[played.thread - 1]?.(written);
    // A silent note is skipped, so a change waits for the next note that is heard.
    if (waited === undefined || played.isSilent) continue;
    const change = waiting.get(played.thread);
    waiting.delete(played.thread);
    const note = { ...written, start: addFractions(written.start, waited) };
    threads[played.thread - 1]?.notes.push(change === undefined ? note : { ...note, change });
  }
  return threads
    .map((thread) => ({ ...thread, notes: notesWithLength(thread.notes) }))
    .filter((thread) => thread.notes.length > 0);
}
