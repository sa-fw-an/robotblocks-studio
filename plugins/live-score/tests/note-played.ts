import type { PlainObject, SentMessage } from '@rbs/plugin-api';

/** The message music sends for a note: sol 4 for a quarter note at the start of the run, but for the `changes`. */
export function notePlayed(changes: PlainObject = {}): SentMessage {
  const { start = 0 } = changes;
  const data = {
    thread: 1,
    pitches: ['sol 4'],
    drums: [],
    instrument: 'electronic synth',
    start,
    length: 0.5,
    wholeNotesPlayed: '0',
    noteValue: '1/4',
    block: 'n1',
    pitchBlocks: ['p1'],
    drumBlocks: [],
  };
  return { name: 'music.notePlayed', data: { ...data, ...changes }, runTime: Number(start) };
}
