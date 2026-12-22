// The same limits as music's tempo blocks.
export const LOWEST_TEMPO = 30;
export const HIGHEST_TEMPO = 1000;

/** Whether the tempo box takes this many beats a minute. */
export function isTempo(bpm: number): boolean {
  return bpm >= LOWEST_TEMPO && bpm <= HIGHEST_TEMPO;
}
