// What a jump to another note costs, in semitones missed for one frame of 0.02 seconds. So a note must last
// about 0.14 seconds, or a wobble or a slide would make notes of its own.
const CHANGE_COST = 3.5;
// Being further off than this costs no more, so a slide passes by without its own notes.
const MOST_MISSED = 1;

function missed(semitone: number, note: number): number {
  return Math.min(MOST_MISSED, Math.abs(semitone - note));
}

/** The whole-semitone note that each pitch belongs to: the line of notes that follows the voice best with the fewest changes. */
export function followPitch(semitones: readonly number[]): number[] {
  const lowest = Math.floor(Math.min(...semitones));
  const highest = Math.ceil(Math.max(...semitones));
  const notes = Array.from({ length: highest - lowest + 1 }, (_unused, index) => lowest + index);
  // The cheapest line that ends on each note so far, and for each frame, where that line came from.
  let costs = notes.map(() => 0);
  const cameFrom: number[][] = [];
  for (const semitone of semitones) {
    const cheapest = costs.indexOf(Math.min(...costs));
    const changed = (costs[cheapest] ?? 0) + CHANGE_COST;
    cameFrom.push(costs.map((cost, index) => (cost <= changed ? index : cheapest)));
    costs = costs.map(
      (cost, index) => Math.min(cost, changed) + missed(semitone, notes[index] ?? 0),
    );
  }
  let place = costs.indexOf(Math.min(...costs));
  const line: number[] = [];
  for (const from of cameFrom.toReversed()) {
    line.push(notes[place] ?? 0);
    place = from[place] ?? place;
  }
  return line.toReversed();
}
