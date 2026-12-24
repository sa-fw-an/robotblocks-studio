// A GIF code is never wider than 12 bits, so the table never holds more than 4096 entries (GIF89a, appendix F).
const MAX_CODE_BITS = 12;
const MAX_TABLE_SIZE = 2 ** MAX_CODE_BITS;
const BITS_PER_BYTE = 8;
// A pixel's color index is one byte, so its codes never start wider than this.
const MAX_MIN_CODE_SIZE = 8;

/** Where the next code starts in the packed data, counted in bits. */
type CodeReader = { data: Uint8Array; bitPosition: number };

// GIF packs each code lowest bit first, and a code may run across two or three bytes.
function readCode(reader: CodeReader, bitCount: number): number | undefined {
  if (reader.bitPosition + bitCount > reader.data.length * BITS_PER_BYTE) return undefined;
  let code = 0;
  for (let bit = 0; bit < bitCount; bit++) {
    const position = reader.bitPosition + bit;
    const byte = reader.data[Math.floor(position / BITS_PER_BYTE)] ?? 0;
    const value = (byte >> (position % BITS_PER_BYTE)) & 1;
    code += value * 2 ** bit;
  }
  reader.bitPosition += bitCount;
  return code;
}

/** The code table so far, how wide codes are now, and the run the last code gave. */
type Decoding = { table: number[][]; codeBits: number; previous: number[] | undefined };

// One entry per color, then two empty ones that stand for the clear code and the end code.
function startDecoding(minCodeSize: number): Decoding {
  const table: number[][] = [];
  for (let color = 0; color < 2 ** minCodeSize; color++) table.push([color]);
  table.push([], []);
  return { table, codeBits: minCodeSize + 1, previous: undefined };
}

// A code one past the table's end is the previous run plus its own first color (the "KwKwK" case).
function runFor(decoding: Decoding, code: number): number[] | undefined {
  const { table, previous } = decoding;
  if (code < table.length) return table[code];
  const first = previous?.[0];
  if (code > table.length || previous === undefined || first === undefined) return undefined;
  return [...previous, first];
}

// Each code adds the run before it plus its own first color; codes widen once the table fills their width.
function learn(decoding: Decoding, run: number[]): void {
  const { table, previous } = decoding;
  const first = run[0];
  if (previous !== undefined && first !== undefined && table.length < MAX_TABLE_SIZE) {
    table.push([...previous, first]);
  }
  if (table.length === 2 ** decoding.codeBits && decoding.codeBits < MAX_CODE_BITS) {
    decoding.codeBits += 1;
  }
  decoding.previous = run;
}

/** Unpacks one image's LZW data into a color index per pixel. Pixels a short file leaves out stay 0. */
export function decodeLzw(data: Uint8Array, minCodeSize: number, pixelCount: number): Uint8Array {
  if (minCodeSize > MAX_MIN_CODE_SIZE) throw new Error('The GIF file has a wrong code size');
  const clearCode = 2 ** minCodeSize;
  const endCode = clearCode + 1;
  const indices = new Uint8Array(pixelCount);
  const reader: CodeReader = { data, bitPosition: 0 };
  let decoding = startDecoding(minCodeSize);
  let written = 0;
  while (written < pixelCount) {
    const code = readCode(reader, decoding.codeBits);
    if (code === undefined || code === endCode) break;
    if (code === clearCode) {
      decoding = startDecoding(minCodeSize);
      continue;
    }
    const run = runFor(decoding, code);
    if (run === undefined) break;
    learn(decoding, run);
    const kept = run.slice(0, pixelCount - written);
    indices.set(kept, written);
    written += kept.length;
  }
  return indices;
}
