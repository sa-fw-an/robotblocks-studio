import type { VoiceFrame } from './voice-frames';

/** A moment of a stretch, which always has a pitch. */
export type PitchedFrame = { at: number; level: number; semitone: number };

// A frame is 0.02 seconds. One or two without a pitch are a slip of the pitch finder, not a breath.
const LONGEST_SLIP = 2;
// Moments further apart than this many seconds have a hole between them.
const HOLE_SECONDS = 0.05;
// How far a dip looks for the loud parts on each side of it: 0.2 seconds.
const DIP_REACH = 10;
// A dip falls below this share of the loud parts on both sides, as between two notes of "da da".
const DIP_SHARE = 0.55;
// Shorter than 0.08 seconds is a click or a cough, not a note.
const SHORTEST_STRETCH = 4;

// Gives a slip the pitch before it, when the voice goes on right after it.
function fillSlips(frames: readonly VoiceFrame[]): VoiceFrame[] {
  const filled = [...frames];
  let lastPitched = -1;
  frames.forEach((frame, index) => {
    if (frame.semitone === undefined) return;
    const slip = index - lastPitched - 1;
    const before = frames[lastPitched];
    if (before !== undefined && slip <= LONGEST_SLIP) {
      for (let place = lastPitched + 1; place < index; place += 1) {
        const slipped = frames[place];
        if (slipped !== undefined) filled[place] = { ...slipped, semitone: before.semitone };
      }
    }
    lastPitched = index;
  });
  return filled;
}

// How loud the voice is there: its second loudest moment, as a burst of one says little.
function loudLevel(frames: readonly VoiceFrame[], from: number, to: number): number {
  const levels = frames.slice(Math.max(0, from), to).map(({ level }) => level);
  const [, secondLoudest = 0] = levels.toSorted((left, right) => right - left);
  return secondLoudest;
}

// Whether the voice dips here and comes back, as it does when the same note is sung again.
function isDip(frames: readonly VoiceFrame[], index: number): boolean {
  const before = loudLevel(frames, index - DIP_REACH, index);
  const after = loudLevel(frames, index + 1, index + 1 + DIP_REACH);
  return (frames[index]?.level ?? 0) < DIP_SHARE * Math.min(before, after);
}

/** The stretches of voice with no breath, no gap and no dip in them. One stretch can still hold several notes that slide into each other. */
export function findStretches(frames: readonly VoiceFrame[]): PitchedFrame[][] {
  const filled = fillSlips(frames);
  const stretches: PitchedFrame[][] = [];
  let current: PitchedFrame[] = [];
  const endStretch = () => {
    if (current.length >= SHORTEST_STRETCH) stretches.push(current);
    current = [];
  };
  filled.forEach(({ at, level, semitone }, index) => {
    const last = current.at(-1);
    if (last !== undefined && at - last.at > HOLE_SECONDS) endStretch();
    if (semitone === undefined || isDip(filled, index)) endStretch();
    else current.push({ at, level, semitone });
  });
  endStretch();
  return stretches;
}
