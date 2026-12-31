import { decodeLzw } from './gif-lzw';

// Block markers and flags from the GIF89a spec, sections 18 to 27.
const SIGNATURE = 'GIF8';
const HEADER_LENGTH = 6;
const EXTENSION = 0x21;
const IMAGE = 0x2c;
const TRAILER = 0x3b;
const GRAPHIC_CONTROL = 0xf9;
const APPLICATION = 0xff;
// Two apps' names mark the same looping block, and browsers loop on both.
const LOOPING_APPS = ['NETSCAPE2.0', 'ANIMEXTS1.0'];
const APP_NAME_LENGTH = 11;
const HAS_COLOR_TABLE = 0x80;
const IS_INTERLACED = 0x40;
const TABLE_SIZE_BITS = 0x07;
const HAS_TRANSPARENCY = 0x01;
const DISPOSAL_SHIFT = 2;
const DISPOSAL_BITS = 0x07;
// A file of a few bytes can claim images of billions of pixels, so all its frames together may hold this many.
const MOST_PIXELS = 250_000_000;

/** One image in a GIF file as stored: a rectangle of color indices, and how to show it. */
export type GifImage = {
  left: number;
  top: number;
  width: number;
  height: number;
  // One color index per pixel, row by row.
  indices: Uint8Array;
  // Red, green, blue for each index: the image's own table, else the file's.
  colors: Uint8Array;
  transparentIndex: number | undefined;
  // What happens to the image after it shows: 2 clears its rectangle, 3 puts back what was there.
  disposal: number;
  // How long it shows, in hundredths of a second, as written in the file.
  delay: number;
};

/** A GIF file's size and images. `loopCount` is undefined when the file doesn't say to loop. */
export type GifFile = { width: number; height: number; images: GifImage[]; loopCount?: number };

type Control = { transparentIndex: number | undefined; disposal: number; delay: number };

const NO_CONTROL: Control = { transparentIndex: undefined, disposal: 0, delay: 0 };

/** The bytes of a file and where reading has got to. */
type Bytes = { data: Uint8Array; position: number };

function readByte(bytes: Bytes): number {
  const byte = bytes.data[bytes.position];
  if (byte === undefined) throw new Error('The GIF file ends too soon');
  bytes.position += 1;
  return byte;
}

function readSlice(bytes: Bytes, length: number): Uint8Array {
  if (bytes.position + length > bytes.data.length) throw new Error('The GIF file ends too soon');
  bytes.position += length;
  return bytes.data.subarray(bytes.position - length, bytes.position);
}

// GIF numbers are two bytes, low byte first.
function numberAt(data: Uint8Array, index: number): number {
  return (data[index] ?? 0) + (data[index + 1] ?? 0) * 256;
}

function readNumber(bytes: Bytes): number {
  return numberAt(readSlice(bytes, 2), 0);
}

// Data comes in sub-blocks of up to 255 bytes, each after its length, ended by a length of 0.
function readSubBlocks(bytes: Bytes): Uint8Array {
  const parts: Uint8Array[] = [];
  for (let length = readByte(bytes); length > 0; length = readByte(bytes)) {
    parts.push(readSlice(bytes, length));
  }
  const joined = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    joined.set(part, offset);
    offset += part.length;
  }
  return joined;
}

function readColorTable(bytes: Bytes, flags: number): Uint8Array | undefined {
  if ((flags & HAS_COLOR_TABLE) === 0) return undefined;
  const colorCount = 2 ** ((flags & TABLE_SIZE_BITS) + 1);
  return readSlice(bytes, colorCount * 3);
}

// The block holds flags, the delay, then the transparent color's index.
function readControl(bytes: Bytes): Control {
  const data = readSubBlocks(bytes);
  const flags = data[0] ?? 0;
  const hasTransparency = (flags & HAS_TRANSPARENCY) !== 0;
  return {
    disposal: (flags >> DISPOSAL_SHIFT) & DISPOSAL_BITS,
    delay: numberAt(data, 1),
    transparentIndex: hasTransparency ? data[3] : undefined,
  };
}

// The looping block is the app's name, then the byte 1 and the loop count.
function readLoopCount(bytes: Bytes): number | undefined {
  const data = readSubBlocks(bytes);
  const name = new TextDecoder().decode(data.subarray(0, APP_NAME_LENGTH));
  if (!LOOPING_APPS.includes(name) || data[APP_NAME_LENGTH] !== 1) return undefined;
  return numberAt(data, APP_NAME_LENGTH + 1);
}

// Interlaced rows come in four passes: every 8th row from 0, every 8th from 4, every 4th from 2, every 2nd from 1.
const PASSES = [
  { first: 0, step: 8 },
  { first: 4, step: 8 },
  { first: 2, step: 4 },
  { first: 1, step: 2 },
];

function deinterlace(indices: Uint8Array, width: number, height: number): Uint8Array {
  const rows = new Uint8Array(indices.length);
  let storedRow = 0;
  for (const pass of PASSES) {
    for (let row = pass.first; row < height; row += pass.step) {
      rows.set(indices.subarray(storedRow * width, (storedRow + 1) * width), row * width);
      storedRow += 1;
    }
  }
  return rows;
}

// Each image becomes a whole frame, and an image may be bigger than its frame.
function countPixels(reading: Reading, width: number, height: number): void {
  const { file } = reading;
  reading.pixelCount += Math.max(width * height, file.width * file.height);
  if (reading.pixelCount > MOST_PIXELS) throw new Error('The GIF file has too many pixels');
}

function readImage(reading: Reading): GifImage {
  const { bytes, globalColors, control } = reading;
  const left = readNumber(bytes);
  const top = readNumber(bytes);
  const width = readNumber(bytes);
  const height = readNumber(bytes);
  countPixels(reading, width, height);
  const flags = readByte(bytes);
  const colors = readColorTable(bytes, flags) ?? globalColors ?? new Uint8Array();
  const minCodeSize = readByte(bytes);
  const stored = decodeLzw(readSubBlocks(bytes), minCodeSize, width * height);
  const indices = (flags & IS_INTERLACED) === 0 ? stored : deinterlace(stored, width, height);
  return { left, top, width, height, indices, colors, ...control };
}

/** What reading has found so far. A graphic control block holds only for the image after it. */
type Reading = {
  bytes: Bytes;
  file: GifFile;
  globalColors: Uint8Array | undefined;
  control: Control;
  pixelCount: number;
};

// Other extensions, like comments, are skipped.
function readExtension(reading: Reading): void {
  const label = readByte(reading.bytes);
  if (label === GRAPHIC_CONTROL) reading.control = readControl(reading.bytes);
  else if (label === APPLICATION) reading.file.loopCount ??= readLoopCount(reading.bytes);
  else readSubBlocks(reading.bytes);
}

/** Reads a GIF file's images. Undefined when the bytes aren't a GIF; throws when the file is broken. */
export function readGif(data: Uint8Array): GifFile | undefined {
  if (new TextDecoder().decode(data.subarray(0, SIGNATURE.length)) !== SIGNATURE) return undefined;
  const bytes = { data, position: HEADER_LENGTH };
  const file: GifFile = { width: readNumber(bytes), height: readNumber(bytes), images: [] };
  const flags = readByte(bytes);
  // The background color and pixel shape: browsers use neither.
  readSlice(bytes, 2);
  const reading: Reading = {
    bytes,
    file,
    globalColors: readColorTable(bytes, flags),
    control: NO_CONTROL,
    pixelCount: 0,
  };
  // A file with no end marker ends where its bytes do, as browsers read it.
  while (bytes.position < data.length) {
    const kind = readByte(bytes);
    if (kind === TRAILER) break;
    if (kind === EXTENSION) {
      readExtension(reading);
    } else if (kind === IMAGE) {
      file.images.push(readImage(reading));
      reading.control = NO_CONTROL;
    } else {
      throw new Error('The GIF file has a block the stage cannot read');
    }
  }
  return file;
}
