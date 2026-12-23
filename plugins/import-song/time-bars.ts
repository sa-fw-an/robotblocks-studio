import { addFractions, makeFraction } from '@rbs/plugin-api';
import type { ImportedNote, PlayedBars, SongChange, TimedSong } from './services';

type HeldChanges = ReadonlyMap<string, SongChange>;

// For each bar, the last change of each kind written before it, in any part.
function changesHeldAt(
  parts: readonly PlayedBars[],
  startChanges: readonly SongChange[],
): HeldChanges[] {
  const barCount = parts.reduce((count, { bars }) => Math.max(count, bars.length), 0);
  let held: HeldChanges = new Map(startChanges.map((change) => [change.kind, change]));
  const heldAtBars: HeldChanges[] = [];
  for (let index = 0; index < barCount; index++) {
    heldAtBars.push(held);
    const written = parts.flatMap(({ bars }) => bars[index]?.changes ?? []);
    if (written.length > 0) {
      held = new Map([...held, ...written.map((change) => [change.kind, change] as const)]);
    }
  }
  return heldAtBars;
}

/** Every part's notes and all changes, each bar placed after the bars played before it. Where play goes
 * back or skips on, the tempo, meter and key written before that bar hold again. */
export function timeBars(
  parts: readonly PlayedBars[],
  startChanges: readonly SongChange[],
): TimedSong {
  const heldAtBars = changesHeldAt(parts, startChanges);
  const again: SongChange[] = [];
  const written: SongChange[] = [];
  const notes = parts.map(({ bars, order }) => {
    const partNotes: ImportedNote[] = [];
    let start = makeFraction(0, 1);
    order.forEach((index, place) => {
      const bar = bars[index];
      if (bar === undefined) return;
      const isJump = place > 0 && order[place - 1] !== index - 1;
      const held = isJump ? [...(heldAtBars[index]?.values() ?? [])] : [];
      const barStart = start;
      again.push(...held.map((change) => ({ ...change, at: barStart })));
      for (const change of bar.changes)
        written.push({ ...change, at: addFractions(start, change.at) });
      for (const note of bar.notes)
        partNotes.push({ ...note, start: addFractions(start, note.start) });
      start = addFractions(start, bar.length);
    });
    return partNotes;
  });
  // At one time the last change of a kind wins, so a bar's own change comes after what held before it.
  return { notes, changes: [...startChanges, ...again, ...written] };
}
