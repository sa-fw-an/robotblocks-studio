import { median } from '../median';
import type { PitchedFrame } from './stretches';

// A pitch finder that slips hears an overtone or half the pitch: this many semitones away.
const SLIPS = [12, -12, 19, -19, 24, -24];
const SLIP_ROOM = 1;
// The pitch jumped when it moved more than this in 0.02 seconds.
const JUMP = 6;
// A slip is over within 0.16 seconds. A real leap lasts longer.
const LONGEST_SLIP = 8;

function splitAtJumps(frames: readonly PitchedFrame[]): PitchedFrame[][] {
  const runs: PitchedFrame[][] = [];
  for (const frame of frames) {
    const run = runs.at(-1);
    const last = run?.at(-1);
    if (last !== undefined && Math.abs(frame.semitone - last.semitone) <= JUMP) run?.push(frame);
    else runs.push([frame]);
  }
  return runs;
}

function pitchOf(run: readonly PitchedFrame[]): number {
  return median(run.map(({ semitone }) => semitone));
}

// How far to move a short run so it joins a long one it slipped away from; 0 when it did not slip.
function slipOf(run: readonly PitchedFrame[], neighbours: readonly PitchedFrame[][]): number {
  const pitch = pitchOf(run);
  for (const neighbour of neighbours) {
    const away = pitch - pitchOf(neighbour);
    const slip = SLIPS.find((each) => Math.abs(away - each) <= SLIP_ROOM);
    if (slip !== undefined) return slip;
  }
  return 0;
}

/** The stretch with each short jump to an overtone moved to where the voice was, just before or just after. */
export function mendOctaveSlips(stretch: readonly PitchedFrame[]): PitchedFrame[] {
  const runs = splitAtJumps(stretch);
  const isLong = (run: readonly PitchedFrame[]) => run.length > LONGEST_SLIP;
  return runs.flatMap((run, index) => {
    if (isLong(run)) return run;
    const before = runs.slice(0, index).findLast(isLong);
    const after = runs.slice(index).find(isLong);
    const slip = slipOf(
      run,
      [before, after].filter((each) => each !== undefined),
    );
    return run.map((frame) => ({ ...frame, semitone: frame.semitone - slip }));
  });
}
