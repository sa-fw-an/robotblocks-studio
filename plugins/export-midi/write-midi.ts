import type { HeadlessRender } from '@rbs/plugin-api';
import { conductorTrack, tempoChangesIn } from './conductor';
import type { Meter } from './conductor';
import type { FromScore } from './from-score';
import { writeMidiFile } from './midi-file';
import { soundTracks } from './sound-tracks';
import { threadNamesIn } from './track-names';
import { makeTempoMap, tickAt, TICKS_PER_QUARTER } from './tempo-map';

/** The tempo and meter a run starts at, before any block changes them. */
export type StartTiming = { quartersPerMinute: number; meter: Meter };

/** A Standard MIDI File of what a headless render played: notes from its bookings, tempo and meter from its messages, its keys, each drum as its General MIDI drum key, and each track named after its thread. Undefined when no note can be written: none played, or each was silent or out of MIDI's range. */
export function writeMidi(
  render: HeadlessRender,
  start: StartTiming,
  fromScore: FromScore,
): Uint8Array | undefined {
  const tempoMap = makeTempoMap(start.quartersPerMinute, tempoChangesIn(render.messages));
  const conductor = conductorTrack(render.messages, tempoMap, start.meter, fromScore);
  const tickOf = (seconds: number) => tickAt(tempoMap, seconds);
  const tracks = soundTracks(
    render.bookings,
    tickOf,
    fromScore.drumKeyOf,
    threadNamesIn(render.messages),
  );
  // A track starts only with a note it can write.
  if (tracks.length === 0) return undefined;
  return writeMidiFile([conductor, ...tracks], TICKS_PER_QUARTER);
}
