import type { VoiceMoment } from '../../sound/services';
import { median } from '../median';
import { followPitch } from './follow-pitch';
import { mendOctaveSlips } from './octave-slips';
import { roundToKeys } from './round-to-keys';
import type { HeardNote, SungNote } from './round-to-keys';
import { steadyOffset } from './steady-offset';
import { findStretches } from './stretches';
import type { PitchedFrame } from './stretches';
import { readFrames } from './voice-frames';

const FRAME_SECONDS = 0.02;
// Shorter than 0.08 seconds is the start or the end of a note, not a note.
const SHORTEST_NOTE = 4;
// A note slides in and out, so its pitch is read from its middle.
const EDGE_SHARE = 0.25;
// Noise jumps about: less than this share of a note stays within a semitone of its pitch.
const STEADY_SHARE = 0.6;

function pitchOf(frames: readonly PitchedFrame[]): number {
  const edge = Math.floor(frames.length * EDGE_SHARE);
  return median(frames.slice(edge, frames.length - edge).map(({ semitone }) => semitone));
}

function isSteady(frames: readonly PitchedFrame[]): boolean {
  const pitch = pitchOf(frames);
  const near = frames.filter(({ semitone }) => Math.abs(semitone - pitch) <= 1);
  return near.length >= frames.length * STEADY_SHARE;
}

// The runs of frames that belong to one note.
function groupByNote(stretch: readonly PitchedFrame[], offset: number): PitchedFrame[][] {
  const line = followPitch(stretch.map(({ semitone }) => semitone - offset));
  const runs: PitchedFrame[][] = [];
  stretch.forEach((frame, index) => {
    const run = runs.at(-1);
    if (run !== undefined && line[index] === line[index - 1]) run.push(frame);
    else runs.push([frame]);
  });
  return runs;
}

function toSungNote(frames: readonly PitchedFrame[]): SungNote {
  const start = frames[0]?.at ?? 0;
  return { start, end: (frames.at(-1)?.at ?? 0) + FRAME_SECONDS, pitch: pitchOf(frames) };
}

function sungNotes(stretches: readonly PitchedFrame[][]): SungNote[] {
  const everyPitch = stretches.flat().map(({ semitone }) => ({ semitone, weight: 1 }));
  const offset = steadyOffset(everyPitch);
  return stretches
    .flatMap((stretch) => groupByNote(stretch, offset))
    .filter((frames) => frames.length >= SHORTEST_NOTE && isSteady(frames))
    .map(toSungNote);
}

// Two halves of one note that a wobble split, with no gap between them, are one note again.
function joinHalves(notes: readonly HeardNote[]): HeardNote[] {
  const joined: HeardNote[] = [];
  for (const note of notes) {
    const last = joined.at(-1);
    const isSameNote =
      last !== undefined &&
      last.semitone === note.semitone &&
      note.start - last.end < FRAME_SECONDS / 2;
    if (isSameNote) joined[joined.length - 1] = { ...last, end: note.end };
    else joined.push(note);
  }
  return joined;
}

/** The notes someone hummed, sang or whistled, from what the microphone heard. None for silence or noise. */
export function hearNotes(moments: readonly VoiceMoment[]): HeardNote[] {
  const stretches = findStretches(readFrames(moments)).map(mendOctaveSlips);
  return joinHalves(roundToKeys(sungNotes(stretches)));
}
