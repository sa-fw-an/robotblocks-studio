// A QR code comes in 40 sizes. Of its four levels of error correction this app uses one, Medium: a code still opens
// with about 15% of it covered or dirty. Both lists are from the QR code standard, smallest size first.

/** The extra bytes that mend a damaged code, for each block of its data. */
const MENDING_BYTES = [
  10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28,
  28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28,
];

/** How many blocks the data is split into. */
const BLOCKS = [
  1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26,
  28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49,
];

/** One size of QR code: its number from 1 to 40, its squares along each side, and how its bytes are split. */
export type CodeSize = {
  number: number;
  side: number;
  // Corner marks between the three big ones, along each side.
  marks: number;
  allBytes: number;
  dataBytes: number;
  blocks: number;
  mendingBytes: number;
};

/** From this size on, a code says its number in two of its corners. */
export const FIRST_NUMBERED = 7;

// The squares left for bytes once the corner marks, the dotted lines and the size's own number are drawn.
function squaresForBytes(number: number, marks: number): number {
  const all = (16 * number + 128) * number + 64;
  if (number === 1) return all;
  const withoutMarks = all - ((25 * marks - 10) * marks - 55);
  return number < FIRST_NUMBERED ? withoutMarks : withoutMarks - 36;
}

function sizeOf(number: number, blocks: number): CodeSize {
  const marks = number === 1 ? 0 : Math.floor(number / 7) + 2;
  const mendingBytes = MENDING_BYTES[number - 1] ?? 0;
  const allBytes = Math.floor(squaresForBytes(number, marks) / 8);
  const dataBytes = allBytes - blocks * mendingBytes;
  return { number, side: number * 4 + 17, marks, allBytes, dataBytes, blocks, mendingBytes };
}

/** Every size, smallest first. */
export const CODE_SIZES: readonly CodeSize[] = BLOCKS.map((blocks, index) =>
  sizeOf(index + 1, blocks),
);
