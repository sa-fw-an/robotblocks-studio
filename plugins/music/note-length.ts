import { addFractions, multiplyFractions, subtractFractions } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import type { MusicThreadMemory, Swing } from './memory';

function isSameFraction(first: Fraction, second: Fraction): boolean {
  return first.top === second.top && first.bottom === second.bottom;
}

// A note of any other value starts the pairs again, as in v3's swing.
function swung(swing: Swing, noteValue: Fraction): Fraction {
  if (!isSameFraction(noteValue, swing.value)) {
    swing.isSecond = false;
    return noteValue;
  }
  const isSecond = swing.isSecond;
  swing.isSecond = !isSecond;
  if (isSecond) return subtractFractions(noteValue, swing.amount);
  return addFractions(noteValue, swing.amount);
}

/** A note value made longer or shorter by the dots, tuplets and swing around it, kept exact (07 §6.2). */
export function noteLength(thread: MusicThreadMemory, noteValue: Fraction): Fraction {
  const length = multiplyFractions(noteValue, thread.lengthFactor);
  return thread.swing === null ? length : swung(thread.swing, length);
}
