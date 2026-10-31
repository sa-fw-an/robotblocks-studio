import type { ScoreDrum } from '../score/services';
import { letterStep } from './written-notes';

/** Where the drum staff puts a drum: the `score` service's `placeDrum`, the exporters' table (11 §6.4). */
export type PlaceDrum = (instrument: string) => ScoreDrum;

/** The step a drum sits on, counted in letters from C0, as a pitch staff counts them. */
export function drumStep(place: ScoreDrum): number {
  return letterStep(place.step, place.octave);
}
