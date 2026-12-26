import { findNextNote, findPlayedNote, markMissed } from './judge';
import type { NoteResults } from './judge';
import { SAME_TIME_SECONDS, barAt } from './song';
import type { PracticeSong, SongNote, SongSound } from './song';
import { clockTimeOf, countInFor, songTimeAt } from './song-line';
import type { CountIn, SongLine } from './song-line';

/** One go at playing a song. Times called `heard` are the clock time that sounds from the speakers now; `now` is the time a new sound can be booked for, a little later. */
export type Practice = {
  song: PracticeSong;
  results: NoteResults;
  line: SongLine;
  countIn: CountIn;
  // Where the count-in ends: nothing of the song sounds before it.
  playFrom: number;
  // The place of the next sound to book.
  nextSound: number;
  // Since when the song has stood still for a key, on the clock.
  waitingSince: number | undefined;
  // Whether any key was pressed, right or not.
  hasPresses: boolean;
};

/** A sound that is due, and the clock time to book it for. */
export type DueSound = { sound: SongSound; at: number };

// A press within this long of a note, before or after, plays it, at any speed. A new player is often this far off, and two beats of a quick song are further apart.
const HIT_SECONDS = 0.2;
// The notes of a chord may be written a moment apart. A song that waits, waits for all of them.
const CHORD_SECONDS = 0.03;
// The first sound is booked this far ahead, and sounds go on being booked this far ahead, so a busy page never makes one late.
const LEAD_SECONDS = 0.1;
const LOOK_AHEAD_SECONDS = 0.25;
// Once the awaited key is pressed the song goes on almost at once, or it would drag behind the player.
const GO_ON_SECONDS = 0.02;
// A press reaches the page a moment after it happened, so a note is only called missed this much later.
const PRESS_TRAVEL_SECONDS = 0.05;
// After the computer slept or the page froze, sounds this late are left out, not all played at once.
const TOO_LATE_SECONDS = 0.3;

// A song in free time has no bars, so it counts four seconds.
const NO_BAR = { beats: 4, seconds: 4 };

/** Starts, or goes on, from this song time, after a count-in of one bar. */
export function startFrom(practice: Practice, songTime: number, speed: number, now: number): void {
  const { song } = practice;
  const countIn = countInFor(barAt(song.bars, songTime) ?? NO_BAR, speed);
  const songAt = songTime - countIn.beats * countIn.beatSeconds;
  const firstSound = song.sounds.findIndex(({ at }) => at >= songTime - SAME_TIME_SECONDS);
  practice.countIn = countIn;
  practice.line = { songAt, clockAt: now + LEAD_SECONDS, speed };
  practice.playFrom = songTime;
  practice.nextSound = firstSound === -1 ? song.sounds.length : firstSound;
  practice.waitingSince = undefined;
}

/** A new go at a song, from its start, with nothing played yet. */
export function makePractice(song: PracticeSong, speed: number, now: number): Practice {
  const practice: Practice = {
    song,
    results: song.notes.map(() => undefined),
    line: { songAt: song.startAt, clockAt: now, speed },
    countIn: { beats: 0, beatSeconds: 0 },
    ...{ playFrom: song.startAt, nextSound: 0, waitingSince: undefined, hasPresses: false },
  };
  startFrom(practice, song.startAt, speed, now);
  return practice;
}

/** When each click of the count-in sounds, on the clock. */
export function countInTimes({ line, countIn, playFrom }: Practice): number[] {
  return Array.from({ length: countIn.beats }, (_click, index) =>
    clockTimeOf(line, playFrom - (countIn.beats - index) * countIn.beatSeconds),
  );
}

/** How many clicks of the count-in are still to come at this song time, the one sounding included. 0 once the song plays. */
export function beatsToGo({ countIn, playFrom }: Practice, songTime: number): number {
  const left = Math.ceil((playFrom - songTime) / countIn.beatSeconds - SAME_TIME_SECONDS);
  return Math.min(Math.max(left, 0), countIn.beats);
}

function slackOf({ line }: Practice): number {
  return HIT_SECONDS * line.speed;
}

// The song stands still at the note it waits for, and goes on a moment after its last key is pressed.
function waitForKeys(practice: Practice, songTime: number, heard: number, now: number): number {
  const { song, results, line } = practice;
  const next = findNextNote(song.notes, results);
  if (practice.waitingSince !== undefined) {
    if (next !== undefined && next.at - line.songAt < CHORD_SECONDS) return line.songAt;
    practice.waitingSince = undefined;
    practice.line = { ...line, clockAt: now + GO_ON_SECONDS };
    return line.songAt;
  }
  if (next === undefined || songTime < next.at) return songTime;
  practice.waitingSince = heard;
  practice.line = { ...line, songAt: next.at, clockAt: heard };
  return next.at;
}

/** Moves the song on to what is heard now and gives its song time. A song that waits stops at each note until its key is pressed; otherwise notes that went by are marked missed. */
export function moveOn(
  practice: Practice,
  clock: { heard: number; now: number },
  isWaitMode: boolean,
): number {
  const { song, results } = practice;
  // Turning waiting off while the song stands still lets it go on from there.
  if (!isWaitMode && practice.waitingSince !== undefined) {
    practice.waitingSince = undefined;
    practice.line = { ...practice.line, clockAt: clock.now + GO_ON_SECONDS };
  }
  const songTime = songTimeAt(practice.line, clock.heard);
  if (isWaitMode) return waitForKeys(practice, songTime, clock.heard, clock.now);
  const { speed } = practice.line;
  markMissed(song.notes, results, songTime, (HIT_SECONDS + PRESS_TRAVEL_SECONDS) * speed);
  return songTime;
}

/** Judges a key pressed when `heard` sounded, and gives the note it played, if any. */
export function pressKey(practice: Practice, key: number, heard: number): SongNote | undefined {
  const { song, results, line, waitingSince } = practice;
  practice.hasPresses = true;
  const isWaiting = waitingSince !== undefined;
  const at = isWaiting ? line.songAt : songTimeAt(line, heard);
  const slack = isWaiting ? CHORD_SECONDS : slackOf(practice);
  const index = findPlayedNote(song.notes, results, { key, at }, slack);
  const note = index === undefined ? undefined : song.notes[index];
  if (index === undefined || note === undefined) return undefined;
  const late = isWaiting ? Math.max(0, heard - waitingSince) : (at - note.at) / line.speed;
  results[index] = { kind: 'played', late };
  return note;
}

/** The keys the song stands still for now; none while it moves. */
export function awaitedNotes({ song, results, line, waitingSince }: Practice): SongNote[] {
  if (waitingSince === undefined) return [];
  return song.notes.filter(
    ({ at }, index) => results[index] === undefined && at - line.songAt < CHORD_SECONDS,
  );
}

/** The sounds to book now, each once. While the song waits, nothing at or after the awaited note is booked. */
export function takeDueSounds(practice: Practice, now: number, isWaitMode: boolean): DueSound[] {
  const { song, results, line } = practice;
  const awaited = isWaitMode ? findNextNote(song.notes, results) : undefined;
  const limit = (awaited?.at ?? Infinity) - SAME_TIME_SECONDS;
  const horizon = songTimeAt(line, now + LOOK_AHEAD_SECONDS);
  const due: DueSound[] = [];
  for (;;) {
    const sound = song.sounds[practice.nextSound];
    if (sound === undefined || sound.at > horizon || sound.at >= limit) return due;
    practice.nextSound += 1;
    const at = clockTimeOf(line, sound.at);
    if (at > now - TOO_LATE_SECONDS) due.push({ sound, at });
  }
}

/** Whether every note was played or missed and the last one has been heard to its end. */
export function isOver({ song, results }: Practice, songTime: number): boolean {
  return songTime >= song.endAt && findNextNote(song.notes, results) === undefined;
}

/** Where to go on after a pause: from there, or from the first note not yet played or missed if that came just before. A pause in the count-in counts in again. */
export function resumeTime({ song, results, playFrom }: Practice, songTime: number): number {
  const next = findNextNote(song.notes, results);
  return Math.min(Math.max(songTime, playFrom), next?.at ?? Infinity);
}
