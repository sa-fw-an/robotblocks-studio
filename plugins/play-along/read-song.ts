import { isList, isPlainObject } from '@rbs/plugin-api';
import type { Booking, HeadlessRender, PlainValue, SentMessage } from '@rbs/plugin-api';
import type { PlayedBar, ReceivedNotePlayed } from '../music/services';
import type { SoundBookings } from '../sound/services';
import { endOfNotes, SAME_TIME_SECONDS } from './song';
import type { Song, SongNote, SongPart, SongSound } from './song';

/** What a song needs besides the render: how high A4 is, and how to count a stack's bars from its messages, up to `endAt`. */
export type SongSettings = {
  a4: number;
  barsOf: (stack: string, messages: readonly SentMessage[], endAt: number) => PlayedBar[];
};

type Thread = { stack: string; name: string };

const LOUDEST_VOLUME = 100;
const SEMITONES_PER_OCTAVE = 12;
// A groove starts a note up to 0.02 seconds late, so one a tie holds on may start a moment after the last one ends.
const LONGEST_HOLD_GAP_SECONDS = 0.03;
// A4, in semitones above C0.
const A4_KEY = 57;
// C0 to C10, wider than any piano. A pitch past them still sounds, but no key can play it.
const LOWEST_KEY = 0;
const HIGHEST_KEY = 120;

/** The piano key nearest to a pitch, in semitones above C0. A pitch between two keys is played on the nearer one. */
export function nearestKey(hz: number, a4: number): number {
  return Math.round(A4_KEY + SEMITONES_PER_OCTAVE * Math.log2(hz / a4));
}

/** How high a piano key sounds, in hertz, in equal temperament. */
export function hertzOfKey(key: number, a4: number): number {
  return a4 * 2 ** ((key - A4_KEY) / SEMITONES_PER_OCTAVE);
}

// Thread ids count up from 1, in the order threads start.
function readThreads(messages: readonly SentMessage[]): Thread[] {
  return messages
    .filter(({ name }) => name === 'run.threadStarted')
    .map(({ data }) => {
      const { stack, name } = isPlainObject(data) ? data : {};
      return {
        stack: typeof stack === 'string' ? stack : '',
        name: typeof name === 'string' ? name : '',
      };
    });
}

function withVolume(
  booked: SoundBookings['sound.note'],
  share: number,
): SoundBookings['sound.note'] {
  const note = { ...booked, volume: booked.volume * share };
  return booked.endVolume === undefined ? note : { ...note, endVolume: booked.endVolume * share };
}

// The song's own master volume is worked into each sound, so practising never changes the app's.
function readSounds(bookings: readonly Booking[], threads: readonly Thread[]): SongSound[] {
  const sounds: SongSound[] = [];
  let share = 1;
  const inOrder = bookings.toSorted((left, right) => left.runTime - right.runTime);
  for (const { name, data } of inOrder) {
    // The sound plugin records exactly SoundBookings under these names.
    if (name === 'sound.masterVolume') {
      share = (data as SoundBookings['sound.masterVolume']).volume / LOUDEST_VOLUME;
    }
    if (name !== 'sound.note' && name !== 'sound.hit') continue;
    const { at, channel } = data as SoundBookings['sound.note' | 'sound.hit'];
    // A channel starts with its thread's id, like `3/sound.piano`.
    const stack = threads[Number(channel.split('/')[0]) - 1]?.stack ?? '';
    if (name === 'sound.note') {
      const note = withVolume(data as SoundBookings['sound.note'], share);
      sounds.push({ kind: 'note', stack, at, note });
    } else {
      const hit = data as SoundBookings['sound.hit'];
      sounds.push({ kind: 'hit', stack, at, hit: { ...hit, volume: hit.volume * share } });
    }
  }
  return sounds;
}

function numbersIn(value: PlainValue | undefined): number[] {
  return isList(value) ? value.filter((item) => typeof item === 'number') : [];
}

// A note tied to the one before goes on sounding, so it makes that note longer and is not pressed again.
function holdOn(notes: SongNote[], hz: number, start: number, end: number): void {
  const held = notes.findLast(
    (note) => note.hz === hz && Math.abs(note.at + note.seconds - start) < LONGEST_HOLD_GAP_SECONDS,
  );
  if (held !== undefined) held.seconds = end - held.at;
}

// With a groove a note is pressed when it is heard, not when it is written.
function pressTime({ start, length, heardStart, heardLength }: ReceivedNotePlayed) {
  return { start: heardStart ?? start, length: heardLength ?? length };
}

function readNote(notes: SongNote[], data: ReceivedNotePlayed, a4: number): void {
  const { start, length } = pressTime(data);
  const { instrument } = data;
  if (typeof start !== 'number' || typeof length !== 'number' || data.isSilent === true) return;
  const heldHz = numbersIn(data.heldHz);
  for (const hz of numbersIn(data.hz)) {
    const key = nearestKey(hz, a4);
    if (heldHz.includes(hz)) holdOn(notes, hz, start, start + length);
    else if (key >= LOWEST_KEY && key <= HIGHEST_KEY) {
      const sound = typeof instrument === 'string' ? instrument : '';
      notes.push({ key, hz, at: start, seconds: length, instrument: sound });
    }
  }
}

// One finger can press a key once at a time: pitches that share a key and a start are one press, and a note ends where its key is pressed again.
function onePressPerKey(notes: readonly SongNote[]): SongNote[] {
  const lastOnKey = new Map<number, SongNote>();
  const kept: SongNote[] = [];
  for (const note of notes.toSorted((left, right) => left.at - right.at || left.key - right.key)) {
    const last = lastOnKey.get(note.key);
    if (last !== undefined && note.at - last.at < SAME_TIME_SECONDS) {
      last.seconds = Math.max(last.seconds, note.seconds);
      continue;
    }
    if (last !== undefined) last.seconds = Math.min(last.seconds, note.at - last.at);
    lastOnKey.set(note.key, note);
    kept.push(note);
  }
  return kept;
}

type StackMessages = { name: string; notes: SongNote[]; threads: Map<number, SentMessage[]> };

// Every stack that started, in that order, with nothing read yet.
function listStacks(threads: readonly Thread[]): Map<string, StackMessages> {
  const stacks = new Map<string, StackMessages>();
  for (const { stack, name } of threads) {
    if (!stacks.has(stack)) stacks.set(stack, { name, notes: [], threads: new Map() });
  }
  return stacks;
}

const BAR_MESSAGES = ['music.notePlayed', 'music.meterChanged'];

// Sorts the messages by stack and thread, and reads the pitches of each note.
function sortByStack(messages: readonly SentMessage[], threads: readonly Thread[], a4: number) {
  const stacks = listStacks(threads);
  for (const message of messages) {
    const { name, data } = message;
    if (!BAR_MESSAGES.includes(name) || !isPlainObject(data)) continue;
    const thread = Number(data.thread);
    const found = stacks.get(threads[thread - 1]?.stack ?? '');
    if (found === undefined) continue;
    const sent = found.threads.get(thread) ?? [];
    sent.push(message);
    found.threads.set(thread, sent);
    if (name === 'music.notePlayed') readNote(found.notes, data, a4);
  }
  return stacks;
}

/** Reads a headless render as a song: a part for each stack that plays pitches out loud, in the order they start, and every sound it booked. */
export function readSong(
  render: Pick<HeadlessRender, 'bookings' | 'messages' | 'endReason'>,
  settings: SongSettings,
): Song {
  const threads = readThreads(render.messages);
  const sounds = readSounds(render.bookings, threads);
  const parts: SongPart[] = [];
  for (const [stack, read] of sortByStack(render.messages, threads, settings.a4)) {
    const notes = onePressPerKey(read.notes);
    if (notes.length === 0) continue;
    // A stack may run in several threads; its first one counts the bars.
    const [first = []] = read.threads.values();
    const bars = settings.barsOf(stack, first, endOfNotes(notes));
    parts.push({ stack, name: read.name, notes, bars });
  }
  const isCut = render.endReason === 'timeLimit' || render.endReason === 'blockLimit';
  return { parts, sounds, isCut, hasFailed: render.endReason === 'error' };
}
