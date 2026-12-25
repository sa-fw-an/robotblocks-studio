import type { VoiceMoment } from '../../sound/services';
import { readFrames } from '../listen/voice-frames';
import type { VoiceFrame } from '../listen/voice-frames';

/** The live line's drawing space: a step across for each moment, and 100 from top to bottom. */
export const LINE_WIDTH = 200;
export const LINE_HEIGHT = 100;
// The line always shows at least an octave, so a steady note looks steady.
const FEWEST_SEMITONES = 14;
// The few wildest pitches, like a slip to an overtone, don't move the line.
const WILD_SHARE = 0.05;
// A jump of more than this between two moments starts the line anew.
const JUMP = 7;
// The name shown is the note of the last tenth of a second.
const NAMED_MOMENTS = 5;

type Line = { path: string; semitone: number | undefined };

function heightOf(semitone: number, middle: number, span: number): number {
  return LINE_HEIGHT * (0.5 - (semitone - middle) / span);
}

function isJump(frame: VoiceFrame, before: VoiceFrame | undefined): boolean {
  if (before?.semitone === undefined || frame.semitone === undefined) return true;
  return Math.abs(frame.semitone - before.semitone) > JUMP;
}

/** What the microphone heard just now as an SVG path, high notes at the top, and the note heard at its end, if any. */
export function drawPitchLine(moments: readonly VoiceMoment[]): Line {
  const frames = readFrames(moments);
  const heard = frames.flatMap(({ semitone }) => (semitone === undefined ? [] : [semitone]));
  const sorted = heard.toSorted((left, right) => left - right);
  const lowest = sorted[Math.floor(sorted.length * WILD_SHARE)] ?? 0;
  const highest = sorted[Math.floor(sorted.length * (1 - WILD_SHARE))] ?? 0;
  const middle = (highest + lowest) / 2;
  const span = Math.max(FEWEST_SEMITONES, highest - lowest + 2);
  // The newest moment is at the end, so the line moves back as it grows.
  const start = LINE_WIDTH - frames.length;
  const path = frames.flatMap((frame, index) => {
    if (frame.semitone === undefined) return [];
    const letter = isJump(frame, frames[index - 1]) ? 'M' : 'L';
    return [
      `${letter}${String(start + index)} ${heightOf(frame.semitone, middle, span).toFixed(1)}`,
    ];
  });
  const named = frames.slice(-NAMED_MOMENTS).findLast(({ semitone }) => semitone !== undefined);
  return { path: path.join(''), semitone: named?.semitone };
}
