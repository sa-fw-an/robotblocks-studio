import { addFractions, makeFraction, multiplyFractions, subtractFractions } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import type { MusicThreadMemory, Swing } from './memory';

function isSameFraction(first: Fraction, second: Fraction): boolean {
  return first.top === second.top && first.bottom === second.bottom;
}

// As in v3, a note of any other value is left alone and doesn't break the pair, and a second note never goes below 0.
function swung(swing: Swing, noteValue: Fraction): Fraction {
  if (!isSameFraction(noteValue, swing.value)) return noteValue;
  const isSecond = swing.isSecond;
  swing.isSecond = !isSecond;
  if (!isSecond) return addFractions(noteValue, swing.amount);
  const shorter = subtractFractions(noteValue, swing.amount);
  return shorter.top < 0 ? makeFraction(0, 1) : shorter;
}

/** A note value made longer or shorter by the dots and tuplets around it, kept exact (07 §6.2). */
export function lengthBeforeSwing(thread: MusicThreadMemory, noteValue: Fraction): Fraction {
  return multiplyFractions(noteValue, thread.lengthFactor);
}

/** A note value made longer or shorter by the dots, tuplets and swing around it, kept exact (07 §6.2). */
export function noteLength(thread: MusicThreadMemory, beforeSwing: Fraction): Fraction {
  return thread.swing === null ? beforeSwing : swung(thread.swing, beforeSwing);
}
