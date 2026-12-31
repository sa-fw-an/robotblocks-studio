// Writes tiny GIF files for tests, byte by byte, following the GIF89a spec.
const MIN_CODE_SIZE = 2;
const CLEAR_CODE = 4;
const END_CODE = 5;
const CODE_BITS = 3;
// Two new table entries after a clear code would widen codes past 3 bits, so the writer clears that often.
const PIXELS_PER_CLEAR = 2;
const SUB_BLOCK_LIMIT = 255;

/** One image of a test GIF: a rectangle of color indices (0 to 3) and how it shows. */
type TestImage = {
  left?: number;
  top?: number;
  width: number;
  height: number;
  indices: number[];
  delay?: number;
  disposal?: number;
  transparentIndex?: number;
  isInterlaced?: boolean;
};

/** A test GIF: its size, four colors as red, green, blue, a loop count if it loops (and the app that marks it), and its images. */
export type TestGif = {
  width: number;
  height: number;
  colors: [number, number, number][];
  loopCount?: number;
  loopingApp?: string;
  images: TestImage[];
};

function word(value: number): number[] {
  return [value % 256, Math.floor(value / 256)];
}

/** A code, and how many bits it is written in. */
type WideCode = { code: number; bits: number };

function packCodes(codes: WideCode[]): number[] {
  const bytes: number[] = [];
  let buffer = 0;
  let bufferedBits = 0;
  for (const { code, bits } of codes) {
    buffer += code * 2 ** bufferedBits;
    bufferedBits += bits;
    while (bufferedBits >= 8) {
      bytes.push(buffer % 256);
      buffer = Math.floor(buffer / 256);
      bufferedBits -= 8;
    }
  }
  return bufferedBits > 0 ? [...bytes, buffer] : bytes;
}

/** LZW data of four-color pixels that starts with `clearCount` clear codes and has no more, so the table fills up and stays full. */
export function packWithoutClearing(indices: number[], clearCount: number): Uint8Array {
  const codes = Array.from({ length: clearCount }, () => ({ code: CLEAR_CODE, bits: CODE_BITS }));
  let bits = CODE_BITS;
  indices.forEach((code, at) => {
    codes.push({ code, bits });
    // The four colors, the clear and the end code fill 6 entries, and each code after the first adds one.
    if (6 + at === 2 ** bits && bits < 12) bits += 1;
  });
  return new Uint8Array(packCodes(codes));
}

function subBlocks(data: number[]): number[] {
  const bytes: number[] = [];
  for (let start = 0; start < data.length; start += SUB_BLOCK_LIMIT) {
    const part = data.slice(start, start + SUB_BLOCK_LIMIT);
    bytes.push(part.length, ...part);
  }
  return [...bytes, 0];
}

// Every pixel is written as its own color code, never as a run, so the data is easy to check.
function encodePixels(indices: number[]): number[] {
  const written = indices.flatMap((index, at) =>
    at % PIXELS_PER_CLEAR === 0 ? [CLEAR_CODE, index] : [index],
  );
  const codes = [...written, END_CODE].map((code) => ({ code, bits: CODE_BITS }));
  return [MIN_CODE_SIZE, ...subBlocks(packCodes(codes))];
}

function writeImage(image: TestImage): number[] {
  const flags = (image.disposal ?? 0) * 4 + (image.transparentIndex === undefined ? 0 : 1);
  const control = [0x21, 0xf9, 4, flags, ...word(image.delay ?? 0), image.transparentIndex ?? 0, 0];
  const place = [...word(image.left ?? 0), ...word(image.top ?? 0)];
  const size = [...word(image.width), ...word(image.height)];
  const descriptor = [0x2c, ...place, ...size, image.isInterlaced === true ? 0x40 : 0];
  return [...control, ...descriptor, ...encodePixels(image.indices)];
}

function writeLooping({ loopCount, loopingApp = 'NETSCAPE2.0' }: TestGif): number[] {
  if (loopCount === undefined) return [];
  const name = [...new TextEncoder().encode(loopingApp)];
  return [0x21, 0xff, name.length, ...name, 3, 1, ...word(loopCount), 0];
}

/** The bytes of a GIF file with a four-color table. */
export function writeGif(gif: TestGif): Uint8Array {
  const header = [...new TextEncoder().encode('GIF89a')];
  // 0x81: a color table of four colors follows.
  const screen = [...word(gif.width), ...word(gif.height), 0x81, 0, 0];
  const colors = gif.colors.flat();
  const images = gif.images.flatMap(writeImage);
  return new Uint8Array([...header, ...screen, ...colors, ...writeLooping(gif), ...images, 0x3b]);
}
