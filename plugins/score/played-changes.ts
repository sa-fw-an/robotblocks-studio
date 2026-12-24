import { isPlainObject, readFraction } from '@rbs/plugin-api';
import type { PlainObject, SentMessage } from '@rbs/plugin-api';
import { canWriteMeter } from './measures';
import type { ScoreMeter } from './services';

/** A key, meter or tempo a thread set before a note, as music's messages said it. A later one of the same kind wins. */
export type PlayedChange = {
  key?: { tonic: string; mode: string };
  meter?: ScoreMeter;
  tempo?: number;
};

// Messages come from the music plugin, so each field is checked before it is used.
function readKey(data: PlainObject): PlayedChange | undefined {
  const { key, mode } = data;
  if (typeof key !== 'string' || typeof mode !== 'string') return undefined;
  return { key: { tonic: key, mode } };
}

function readMeter(data: PlainObject): PlayedChange | undefined {
  const { beatsPerBar, beatValue } = data;
  if (typeof beatsPerBar !== 'number') return undefined;
  const beat = typeof beatValue === 'string' ? readFraction(beatValue) : undefined;
  if (beat === undefined) return undefined;
  const meter = { beatsPerBar, beatValue: beat };
  // The part keeps the meter it had.
  return canWriteMeter(meter) ? { meter } : undefined;
}

function readTempo(data: PlainObject): PlayedChange | undefined {
  return typeof data.bpm === 'number' ? { tempo: data.bpm } : undefined;
}

const READERS: Record<string, (data: PlainObject) => PlayedChange | undefined> = {
  'music.keyChanged': readKey,
  'music.meterChanged': readMeter,
  'music.tempoChanged': readTempo,
};

/** The thread and change of a `music.keyChanged`, `meterChanged` or `tempoChanged` message; undefined for any other, or one with a bad field. */
export function readChange(
  message: SentMessage,
): { thread: number; change: PlayedChange } | undefined {
  const read = READERS[message.name];
  const data = message.data;
  if (read === undefined || !isPlainObject(data) || typeof data.thread !== 'number') {
    return undefined;
  }
  const change = read(data);
  return change === undefined ? undefined : { thread: data.thread, change };
}
