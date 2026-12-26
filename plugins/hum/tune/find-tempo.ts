import type { HeardNote } from '../listen/round-to-keys';
import { SHORT, startGaps } from './snap-lengths';

const SLOWEST = 50;
const FASTEST = 180;
const SIXTEENTHS_PER_EIGHTH = 2;
// With fewer notes than this there is no beat to find.
const FEWEST_NOTES = 5;
// How plain a note value is, by its length in eighth notes: a quarter or a half costs nothing, others a little.
const PLAIN_COST: Record<number, number> = { 1: 0.07, 2: 0, 3: 0.15, 4: 0.02, 6: 0.1, 8: 0.05 };
const ODD_COST = 0.15;
// A tempo twice or half the project's costs this much, so a tune near the project's tempo keeps to it.
const FAR_COST = 0.06;
// Someone who hums along to the beat is still a little early or late: within this share of the project's tempo.
const ALONG_WITH_BEAT = 0.1;

// How badly one gap between two notes fits the beat: how far it is from a note value, and how odd that value is.
function misfit(gap: number): number {
  if (gap < SHORT) return Math.abs(gap - 1) / SIXTEENTHS_PER_EIGHTH + ODD_COST;
  const eighths = gap / SIXTEENTHS_PER_EIGHTH;
  const nearest = Math.round(eighths);
  return Math.abs(eighths - nearest) + (PLAIN_COST[nearest] ?? ODD_COST);
}

function misfitAt(notes: readonly HeardNote[], bpm: number, projectTempo: number): number {
  const gaps = startGaps(notes, bpm);
  const sum = gaps.reduce((total, gap) => total + misfit(gap), 0);
  return sum / gaps.length + FAR_COST * Math.abs(Math.log2(bpm / projectTempo));
}

/** The tempo the notes were hummed at, in whole quarter notes a minute: the one whose note values fit them best. */
export function findTempo(notes: readonly HeardNote[], projectTempo: number): number {
  if (notes.length < FEWEST_NOTES) return projectTempo;
  let best = projectTempo;
  let least = misfitAt(notes, projectTempo, projectTempo);
  for (let bpm = SLOWEST; bpm <= FASTEST; bpm += 1) {
    const cost = misfitAt(notes, bpm, projectTempo);
    if (cost >= least) continue;
    best = bpm;
    least = cost;
  }
  return best;
}

/** The tempo to write the notes at: the project's when they were hummed along to it, else the one they were hummed at. */
export function tempoToWrite(hummedTempo: number, projectTempo: number): number {
  const isAlong = Math.abs(hummedTempo / projectTempo - 1) <= ALONG_WITH_BEAT;
  return isAlong ? projectTempo : hummedTempo;
}
