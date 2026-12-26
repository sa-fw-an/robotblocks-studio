/** A pitch in semitones, and how much it counts, like how long it lasted. */
export type WeighedPitch = { semitone: number; weight: number };

const FULL_TURN = 2 * Math.PI;

/** How far the pitches sit from the piano's keys, from -0.5 to 0.5: someone a quarter tone flat all the way gives -0.5 or so. */
export function steadyOffset(pitches: readonly WeighedPitch[]): number {
  // Each pitch is a point on a circle that goes round once a semitone, so 0.9 and 0.1 are close together.
  let across = 0;
  let up = 0;
  for (const { semitone, weight } of pitches) {
    across += weight * Math.cos(FULL_TURN * semitone);
    up += weight * Math.sin(FULL_TURN * semitone);
  }
  return Math.atan2(up, across) / FULL_TURN;
}
