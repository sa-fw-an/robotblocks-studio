import type { SentMessage } from '@rbs/plugin-api';
import type { PlayedBar } from '../../music/services';
import type { PracticeSong, SongNote, SongSound } from '../song';

/** A note for tests: a sine on this key, half a second long unless said. */
export function noteAt(at: number, key: number, seconds = 0.5): SongNote {
  return { key, at, seconds, hz: 440 * 2 ** ((key - 57) / 12), instrument: 'sound.sine' };
}

/** A sound of a stack at this time, on channel `1/sound.sine`. */
export function soundAt(at: number, stack = 'other', length = 0.5): SongSound {
  const note = { channel: '1/sound.sine', instrument: 'sound.sine', hz: 440, length, volume: 50 };
  return { kind: 'note', stack, at, note };
}

/** Bars of 4 beats, two seconds each, from song time 0. */
export function barsOf(count: number): PlayedBar[] {
  return Array.from({ length: count }, (_bar, index) => ({
    ...{ number: index + 1, at: index * 2, seconds: 2, beats: 4 },
  }));
}

/** A song of the stack `melody` with these notes, and sounds of its own and of another stack. */
export function makeSong(notes: SongNote[], sounds: SongSound[] = []): PracticeSong {
  const endAt = notes.reduce((end, note) => Math.max(end, note.at + note.seconds), 0);
  return { stack: 'melody', notes, sounds, bars: barsOf(Math.ceil(endAt / 2)), startAt: 0, endAt };
}

/** What music sends for a quarter note, two seconds to the whole note, unless told otherwise. */
export function notePlayed(place: string, data: Record<string, unknown> = {}): SentMessage {
  const [top = 0, bottom = 1] = place.split('/').map(Number);
  const note = {
    ...{ thread: 1, start: (top / bottom) * 2, length: 0.5, wholeNotesPlayed: place },
    ...{ noteValue: '1/4', hz: [440], instrument: 'sound.sine' },
  };
  // Every value a test gives is plain data, as a message's is.
  return { name: 'music.notePlayed', data: { ...note, ...data } };
}

export function meterChanged(beatsPerBar: number, beatValue: string, thread = 1): SentMessage {
  return { name: 'music.meterChanged', data: { thread, beatsPerBar, beatValue } };
}

export function threadStarted(stack: string, name = ''): SentMessage {
  return { name: 'run.threadStarted', data: { stack, name } };
}
