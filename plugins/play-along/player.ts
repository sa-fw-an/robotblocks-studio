import type { SoundClockService, SoundService } from '../sound/services';
import { findNextNote } from './judge';
import { nearestOctave } from './piano';
import {
  awaitedNotes,
  beatsToGo,
  isOver,
  makePractice,
  moveOn,
  pressKey,
  resumeTime,
  startFrom,
} from './practice';
import type { Practice } from './practice';
import type { PracticeSong, SongNote } from './song';
import { bookClicks, bookDue, cancelSounds, instrumentsOf, quieten } from './song-sounds';
import { makeSteadyClock } from './steady-clock';
import type { SteadyClock } from './steady-clock';
import { summarize } from './summary';
import type { Summary } from './summary';

// What the player is doing. `starting` is while sound turns on and the instruments load.
type PlayerStatus = 'ready' | 'starting' | 'playing' | 'paused' | 'done';

/** The choices a person makes: how fast, whether their own part sounds softly too, and whether the song waits for them. */
export type PlaySettings = { speed: number; isPartHeard: boolean; isWaitMode: boolean };

/** What the player needs: the sound services, the page's clock in seconds, how high A4 is, and who to tell when something shown changed. */
export type PlayerParts = {
  sound: SoundService;
  clock: SoundClockService;
  pageTime: () => number;
  hertzOfKey: (key: number) => number;
  tellChange: () => void;
};

/** A key pressed on any piano. `id` says which one, like `midi/60`, so its release finds it. A letter key has no octave of its own, so it sounds in the one the song asks for. */
export type PlayedKey = { id: string; key: number; pageTime: number; hasOctave: boolean };

/** One song being practised, from before Play to its summary. */
export type Player = {
  parts: PlayerParts;
  settings: PlaySettings;
  status: PlayerStatus;
  practice: Practice;
  // The song time shown now.
  songTime: number;
  steady: SteadyClock;
  // The keys down now: the piano key each one sounds, by its id.
  heldKeys: Map<string, number>;
  awaited: SongNote[];
  summary: Summary | undefined;
  // True after the browser gave no sound.
  hasNoSound: boolean;
  // Counts the starts, so one that was paused while it loaded does not begin later.
  startCount: number;
};

type KeySound = Pick<SongNote, 'key' | 'hz' | 'instrument'>;

const KEY_CHANNEL = 'play-along/key';
const KEY_VOLUME = 60;

function heardNow({ clock }: PlayerParts): number {
  return clock.now() - clock.outputDelay();
}

/** A player that stands at the start of this song. */
export function makePlayer(parts: PlayerParts, song: PracticeSong, settings: PlaySettings): Player {
  const practice = makePractice(song, settings.speed, 0);
  return {
    ...{ parts, settings, practice, status: 'ready', songTime: practice.line.songAt },
    steady: makeSteadyClock(0, 0),
    heldKeys: new Map(),
    ...{ awaited: [], summary: undefined, hasNoSound: false, startCount: 0 },
  };
}

// Plays from this song time, after the count-in.
function playFrom(player: Player, songTime: number): void {
  const { parts, practice, settings } = player;
  startFrom(practice, songTime, settings.speed, parts.clock.now());
  player.steady = makeSteadyClock(parts.pageTime(), heardNow(parts));
  player.songTime = practice.line.songAt;
  player.awaited = [];
  bookClicks(parts.clock, practice);
}

/** Puts the player back at the start of a song, silent. */
export function openSong(player: Player, song: PracticeSong): void {
  player.startCount += 1;
  quieten(player.parts, player.practice.song);
  player.practice = makePractice(song, player.settings.speed, 0);
  player.songTime = player.practice.line.songAt;
  player.status = 'ready';
  player.awaited = [];
  player.summary = undefined;
  player.parts.tellChange();
}

/** Plays from the start, or goes on after a pause. Call it from a click, which the browser asks for before it gives sound. */
export async function play(player: Player): Promise<void> {
  const { parts } = player;
  if (player.status === 'done') openSong(player, player.practice.song);
  player.startCount += 1;
  const start = player.startCount;
  player.status = 'starting';
  parts.tellChange();
  const [hasSound] = await Promise.all([
    parts.clock.turnOn(),
    parts.sound.load(instrumentsOf(player.practice.song)),
  ]);
  if (start !== player.startCount) return;
  player.hasNoSound = !hasSound;
  player.status = hasSound ? 'playing' : 'paused';
  if (hasSound) playFrom(player, resumeTime(player.practice, player.songTime));
  parts.tellChange();
}

/** Stands still. Nothing booked sounds any more, and Play goes on from here. */
export function pause(player: Player): void {
  if (player.status !== 'playing' && player.status !== 'starting') return;
  player.startCount += 1;
  player.status = 'paused';
  player.awaited = [];
  quieten(player.parts, player.practice.song);
  player.parts.tellChange();
}

/** Ends this go. After at least one note there is a summary; before that the song is back at its start. */
export function finish(player: Player): void {
  const { practice, parts } = player;
  const summary = summarize(practice);
  if (summary.noteCount === 0) {
    openSong(player, practice.song);
    return;
  }
  player.startCount += 1;
  player.status = 'done';
  player.awaited = [];
  player.summary = summary;
  // Only what is still to come is dropped, so the last notes ring out.
  cancelSounds(parts, practice.song);
  parts.tellChange();
}

/** Changes a choice. A new speed while playing counts in again from here, so the change never takes anyone by surprise. */
export function changeSettings(player: Player, settings: PlaySettings): void {
  const isNewSpeed = settings.speed !== player.settings.speed;
  player.settings = settings;
  if (isNewSpeed && player.status === 'playing') {
    quieten(player.parts, player.practice.song);
    playFrom(player, resumeTime(player.practice, player.songTime));
  }
  player.parts.tellChange();
}

function noteAwaited(player: Player): void {
  const awaited = awaitedNotes(player.practice);
  const isSame =
    awaited.length === player.awaited.length &&
    awaited.every((note, index) => note === player.awaited[index]);
  if (isSame) return;
  player.awaited = awaited;
  player.parts.tellChange();
}

/** Moves on to this moment: books what is due, marks what went by, and ends the song after its last note. Call it on each frame. */
export function tick(player: Player): void {
  const { parts, practice, settings, steady } = player;
  if (player.status !== 'playing') return;
  const now = parts.clock.now();
  const pageTime = parts.pageTime();
  steady.update(pageTime, heardNow(parts));
  const heard = steady.heardAt(pageTime);
  player.songTime = moveOn(practice, { heard, now }, settings.isWaitMode);
  bookDue(parts.clock, practice, settings);
  noteAwaited(player);
  if (isOver(practice, player.songTime)) finish(player);
}

/** The beats still to count before the song starts, for the big number on the picture. */
export function countShown(player: Player): number {
  return player.status === 'playing' ? beatsToGo(player.practice, player.songTime) : 0;
}

// The note the song asks for next, else its last one. A song always has a note, so this finds one.
function nearNote({ practice }: Player): SongNote | undefined {
  return findNextNote(practice.song.notes, practice.results) ?? practice.song.notes.at(-1);
}

// What a press sounds like: the song's own note when it plays one, else the pitch of the key pressed, on the instrument the song plays near here.
function soundOf(player: Player, pressed: PlayedKey, played: SongNote | undefined): KeySound {
  if (played !== undefined && (!pressed.hasOctave || played.key === pressed.key)) return played;
  const near = played ?? nearNote(player);
  const key = pressed.hasOctave ? pressed.key : nearestOctave(pressed.key, near?.key ?? 0);
  return { key, hz: player.parts.hertzOfKey(key), instrument: near?.instrument ?? '' };
}

/** Presses a key: it sounds at once, and while the song plays it may play one of its notes. */
export function pressPianoKey(player: Player, pressed: PlayedKey): void {
  const { parts, practice, heldKeys, status } = player;
  if (heldKeys.has(pressed.id)) return;
  const heard = player.steady.heardAt(pressed.pageTime);
  const played = status === 'playing' ? pressKey(practice, pressed.key, heard) : undefined;
  const { key, hz, instrument } = soundOf(player, pressed, played);
  heldKeys.set(pressed.id, key);
  const channel = `${KEY_CHANNEL}/${pressed.id}`;
  parts.sound.holdNow({ channel, instrument, hz, volume: KEY_VOLUME });
  parts.tellChange();
}

/** Lets go of a key, so its sound fades. */
export function releasePianoKey(player: Player, id: string): void {
  if (!player.heldKeys.delete(id)) return;
  player.parts.sound.releaseNow(`${KEY_CHANNEL}/${id}`);
  player.parts.tellChange();
}

/** Lets go of every key whose id starts so, like all of a MIDI piano that was unplugged. An empty start means every key. */
export function releaseKeys(player: Player, idStart: string): void {
  for (const id of [...player.heldKeys.keys()]) {
    if (id.startsWith(idStart)) releasePianoKey(player, id);
  }
}

/** Silences everything, for when the tool closes. */
export function closePlayer(player: Player): void {
  player.startCount += 1;
  quieten(player.parts, player.practice.song);
  releaseKeys(player, '');
}
