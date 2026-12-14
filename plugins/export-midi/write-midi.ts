import type { HeadlessRender } from '@rbs/plugin-api';
import { conductorTrack, tempoChangesIn } from './conductor';
import type { Meter } from './conductor';
import type { KeyChange } from './key-changes';
import { writeMidiFile } from './midi-file';
import { soundTracks } from './sound-tracks';
import type { DrumKeyOf } from './sound-tracks';
import { makeTempoMap, tickAt, TICKS_PER_QUARTER } from './tempo-map';

/** The tempo and meter a run starts at, before any block changes them. */
export type StartTiming = { quartersPerMinute: number; meter: Meter };

/** A Standard MIDI File of what a headless render played: notes from its bookings, tempo and meter from its messages, its keys, and each drum as its General MIDI drum key. */
export function writeMidi(
  render: HeadlessRender,
  start: StartTiming,
  keys: readonly KeyChange[],
  drumKeyOf: DrumKeyOf,
): Uint8Array {
  const tempoMap = makeTempoMap(start.quartersPerMinute, tempoChangesIn(render.messages));
  const conductor = conductorTrack(render.messages, tempoMap, start.meter, keys);
  const tracks = soundTracks(render.bookings, (seconds) => tickAt(tempoMap, seconds), drumKeyOf);
  return writeMidiFile([conductor, ...tracks], TICKS_PER_QUARTER);
}
