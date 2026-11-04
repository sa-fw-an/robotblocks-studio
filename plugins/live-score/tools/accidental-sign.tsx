import {
  DOUBLE_SHARP_OUTLINE,
  FLAT_OUTLINE,
  NATURAL_OUTLINE,
  SHARP_OUTLINE,
} from '../staff-glyphs';
import { outlineTransform } from '../staff-symbols';

// Each sign by how many semitones it raises; a double flat is two flats side by side.
const OUTLINES: Record<number, string[]> = {
  [-2]: [FLAT_OUTLINE, FLAT_OUTLINE],
  [-1]: [FLAT_OUTLINE],
  0: [NATURAL_OUTLINE],
  1: [SHARP_OUTLINE],
  2: [DOUBLE_SHARP_OUTLINE],
};
// How far apart a double flat's two flats sit, in steps.
const DOUBLE_FLAT_GAP = 1.3;

// Two flats sit either side of the sign's middle; one outline sits on it.
function outlineX(index: number, count: number): number {
  return (index - (count - 1) / 2) * DOUBLE_FLAT_GAP;
}

/** An accidental (♭ ♮ ♯ and the doubles) centred on its line or space at (x, y); `alter` is how many semitones it raises. */
export function AccidentalSign({ alter, x, y }: { alter: number; x: number; y: number }) {
  const outlines = OUTLINES[alter] ?? [];
  return (
    <g className="live-score-sign" data-alter={alter} transform={outlineTransform(x, y)}>
      {outlines.map((outline, index) => (
        <path
          key={index}
          d={outline}
          transform={`translate(${String(outlineX(index, outlines.length))} 0)`}
        />
      ))}
    </g>
  );
}
