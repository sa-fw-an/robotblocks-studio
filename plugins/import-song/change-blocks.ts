import type { NewBlock } from '@rbs/plugin-api';
import { fractionToText } from '@rbs/plugin-api';
import type { SongChange } from './services';
import { toSteps } from './song-steps';

/** A key as `set-key` saves it, like `{ tonic: 'D', mode: 'minor' }`. */
export type Key = { tonic: string; mode: string };

/** A block that changes the tempo, meter or key, at the step it happens on. */
export type TimedChange = { step: number; block: NewBlock };

// The music plugin keeps tempos to 30–1000 beats a minute, and an import's beat is a quarter note.
const LOWEST_TEMPO = 30;
const HIGHEST_TEMPO = 1000;
const TEMPO_HUNDREDTHS = 100;

// A tempo to the hundredth, so a file's 89.99996 reads as 90.
function changeBlock(change: SongChange): NewBlock {
  if (change.kind === 'tempo') {
    const hundredths = Math.round(change.quartersPerMinute * TEMPO_HUNDREDTHS) / TEMPO_HUNDREDTHS;
    const bpm = Math.min(Math.max(hundredths, LOWEST_TEMPO), HIGHEST_TEMPO);
    return { name: 'music.set-tempo', slots: { bpm, 'beat-value': '1/4' } };
  }
  if (change.kind === 'meter') {
    const value =
      change.beatValue.bottom === 1 ? change.beatValue.top : fractionToText(change.beatValue);
    return { name: 'music.set-meter', slots: { beats: change.beats, value } };
  }
  if (change.kind === 'pickup') {
    return { name: 'music.pickup', slots: { length: fractionToText(change.length) } };
  }
  return { name: 'music.set-key', slots: { key: change.key.tonic, mode: change.key.mode } };
}

/** The song's changes as blocks in time order. At one step the last change of each kind wins,
 * and a change to what already holds is left out. */
export function changeBlocks(changes: readonly SongChange[], perWholeNote: number): TimedChange[] {
  const lastAtStep = new Map<string, TimedChange>();
  for (const change of changes) {
    const step = toSteps(change.at, perWholeNote);
    lastAtStep.set(`${String(step)} ${change.kind}`, { step, block: changeBlock(change) });
  }
  const holding = new Map<string, string>();
  return [...lastAtStep.values()]
    .toSorted((first, second) => first.step - second.step)
    .filter(({ block }) => {
      const slots = JSON.stringify(block.slots);
      if (holding.get(block.name) === slots) return false;
      holding.set(block.name, slots);
      return true;
    });
}

/** Each key of the song with the step it starts on, in time order, to spell pitches by. */
export function keySteps(changes: readonly SongChange[], perWholeNote: number) {
  return changes
    .flatMap((change) =>
      change.kind === 'key' ? [{ step: toSteps(change.at, perWholeNote), key: change.key }] : [],
    )
    .toSorted((first, second) => first.step - second.step);
}
