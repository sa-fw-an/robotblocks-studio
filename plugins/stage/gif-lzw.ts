// A GIF code is never wider than 12 bits, so the table never holds more than 4096 entries (GIF89a, appendix F).
const MAX_CODE_BITS = 12;
const MAX_TABLE_SIZE = 2 ** MAX_CODE_BITS;
const BITS_PER_BYTE = 8;
// A pixel's color index is one byte, so its codes never start wider than this.
const MAX_MIN_CODE_SIZE = 8;

/** The packed data, the next byte to take, and the bits taken but not yet used, lowest first. */
type CodeReader = { data: Uint8Array; nextByte: number; bits: number; bitCount: number };

// GIF packs each code lowest bit first, and a code may run across two or three bytes.
function readCode(reader: CodeReader, codeBits: number): number | undefined {
  while (reader.bitCount < codeBits) {
    const byte = reader.data[reader.nextByte];
    if (byte === undefined) return undefined;
    reader.nextByte += 1;
    reader.bits |= byte << reader.bitCount;
    reader.bitCount += BITS_PER_BYTE;
  }
  const code = reader.bits & (2 ** codeBits - 1);
  reader.bits >>= codeBits;
  reader.bitCount -= codeBits;
  return code;
}

/** The runs of color indices the codes stand for. A run is the run of another code, `before`, and one more color,
 * `last`, so an entry never holds a copy of its run. */
type CodeTable = {
  before: Uint16Array;
  last: Uint8Array;
  first: Uint8Array;
  runLength: Uint16Array;
};

// Each color is a run of its own. The entries after the colors are written before they are read.
function makeTable(colorCount: number): CodeTable {
  const table = {
    before: new Uint16Array(MAX_TABLE_SIZE),
    last: new Uint8Array(MAX_TABLE_SIZE),
    first: new Uint8Array(MAX_TABLE_SIZE),
    runLength: new Uint16Array(MAX_TABLE_SIZE),
  };
  for (let color = 0; color < colorCount; color++) {
    table.last[color] = color;
    table.first[color] = color;
    table.runLength[color] = 1;
  }
  return table;
}

// A new entry is the previous run plus the first color of the run after it. When that is the new entry
// itself, it starts with the previous run's first color (the "KwKwK" case).
function addEntry(table: CodeTable, entry: number, previous: number, code: number): void {
  table.before[entry] = previous;
  table.first[entry] = table.first[previous] ?? 0;
  table.last[entry] = table.first[code] ?? 0;
  table.runLength[entry] = (table.runLength[previous] ?? 0) + 1;
}

// A run is found from its last color back to its first. Colors past the last pixel fall outside `indices`.
function writeRun(table: CodeTable, code: number, indices: Uint8Array, start: number): number {
  const end = start + (table.runLength[code] ?? 0);
  let entry = code;
  for (let at = end - 1; at >= start; at--) {
    indices[at] = table.last[entry] ?? 0;
    entry = table.before[entry] ?? 0;
  }
  return end;
}

/** How many entries the table has, how wide codes are now, and the code before this one. */
type Decoding = { tableSize: number; codeBits: number; previous: number | undefined };

function startDecoding(minCodeSize: number): Decoding {
  // The colors, then two entries that stand for the clear code and the end code.
  return { tableSize: 2 ** minCodeSize + 2, codeBits: minCodeSize + 1, previous: undefined };
}

// Only the entry a code is about to add may be used before it is in the table.
function isKnown({ tableSize, previous }: Decoding, code: number): boolean {
  return code < tableSize || (code === tableSize && previous !== undefined);
}

// Each code after the first adds an entry; codes widen once the table fills their width.
function learn(decoding: Decoding, table: CodeTable, code: number): void {
  const { previous } = decoding;
  if (previous !== undefined && decoding.tableSize < MAX_TABLE_SIZE) {
    addEntry(table, decoding.tableSize, previous, code);
    decoding.tableSize += 1;
  }
  if (decoding.tableSize === 2 ** decoding.codeBits && decoding.codeBits < MAX_CODE_BITS) {
    decoding.codeBits += 1;
  }
  decoding.previous = code;
}

/** Unpacks one image's LZW data into a color index per pixel. Pixels a short file leaves out stay 0. */
export function decodeLzw(data: Uint8Array, minCodeSize: number, pixelCount: number): Uint8Array {
  if (minCodeSize > MAX_MIN_CODE_SIZE) throw new Error('The GIF file has a wrong code size');
  const clearCode = 2 ** minCodeSize;
  const endCode = clearCode + 1;
  const indices = new Uint8Array(pixelCount);
  const reader: CodeReader = { data, nextByte: 0, bits: 0, bitCount: 0 };
  const table = makeTable(clearCode);
  let decoding = startDecoding(minCodeSize);
  let written = 0;
  while (written < pixelCount) {
    const code = readCode(reader, decoding.codeBits);
    if (code === undefined || code === endCode) break;
    if (code === clearCode) {
      decoding = startDecoding(minCodeSize);
      continue;
    }
    if (!isKnown(decoding, code)) break;
    learn(decoding, table, code);
    written = writeRun(table, code, indices, written);
  }
  return indices;
}
