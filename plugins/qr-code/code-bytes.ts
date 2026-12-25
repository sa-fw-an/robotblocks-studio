import { CODE_SIZES } from './code-sizes';
import type { CodeSize } from './code-sizes';
import { mendingBytesFor } from './error-correction';

// Says that plain bytes follow, not digits or Japanese letters.
const BYTE_MODE = 0b0100;
const MODE_BITS = 4;
// The standard fills the space after the data with these two, in turn.
const FILLERS = [0xec, 0x11];
// A code this big counts its bytes with 16 bits, a smaller one with 8.
const FIRST_LONG_COUNT = 10;

const countBits = (size: CodeSize) => (size.number < FIRST_LONG_COUNT ? 8 : 16);

function bitsOf(value: number, count: number): number[] {
  return Array.from({ length: count }, (_bit, index) => (value >>> (count - 1 - index)) & 1);
}

function bytesOf(bits: readonly number[]): number[] {
  const bytes = Array<number>(Math.ceil(bits.length / 8)).fill(0);
  return bytes.map((_byte, index) => {
    const eight = Array.from({ length: 8 }, (_bit, place) => bits[index * 8 + place] ?? 0);
    return eight.reduce((byte, bit) => byte * 2 + bit, 0);
  });
}

function dataBytesFor(text: Uint8Array, size: CodeSize): number[] {
  const bits = [
    ...bitsOf(BYTE_MODE, MODE_BITS),
    ...bitsOf(text.length, countBits(size)),
    ...[...text].flatMap((byte) => bitsOf(byte, 8)),
  ];
  // Four empty bits end the data, unless the code is full. Whole bytes always leave exactly those four.
  const bytes = bytesOf(bits);
  while (bytes.length < size.dataBytes) {
    bytes.push(FILLERS[(bytes.length - Math.ceil(bits.length / 8)) % 2] ?? 0);
  }
  return bytes;
}

// The first blocks may be one byte shorter than the rest.
function splitIntoBlocks(data: readonly number[], size: CodeSize): number[][] {
  const short = Math.floor(size.dataBytes / size.blocks);
  const longBlocks = size.dataBytes % size.blocks;
  let start = 0;
  return Array.from({ length: size.blocks }, (_block, index) => {
    const end = start + short + (index < size.blocks - longBlocks ? 0 : 1);
    const block = data.slice(start, end);
    start = end;
    return block;
  });
}

// The first byte of each block, then the second of each. A stain then harms a little of many blocks, which can be mended.
function takeInTurn(blocks: readonly number[][]): number[] {
  const longest = Math.max(...blocks.map((block) => block.length));
  return Array.from({ length: longest }, (_byte, index) =>
    blocks.flatMap((block) => block[index] ?? []),
  ).flat();
}

/** The bytes to draw for a text, and the smallest size they fit in. Undefined when the text is too long for any. */
export function makeCodeBytes(text: string): { size: CodeSize; bytes: number[] } | undefined {
  const typed = new TextEncoder().encode(text);
  const size = CODE_SIZES.find(
    (each) => MODE_BITS + countBits(each) + typed.length * 8 <= each.dataBytes * 8,
  );
  if (size === undefined) return undefined;
  const blocks = splitIntoBlocks(dataBytesFor(typed, size), size);
  const mending = blocks.map((block) => mendingBytesFor(block, size.mendingBytes));
  return { size, bytes: [...takeInTurn(blocks), ...takeInTurn(mending)] };
}
