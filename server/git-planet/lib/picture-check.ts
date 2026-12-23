const PNG_DATA_URL = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/;
// The app sends no bigger picture than this, as a data URL.
const MOST_PICTURE_CHARS = 150_000;
// A small file can hold a huge picture that fills the memory of everyone who looks at it.
const MOST_SIDE_PIXELS = 1_000;
// A PNG starts with these 8 bytes, then a first part named IHDR that holds the width and the height.
const PNG_START = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const NAME_AT = 12;
const WIDTH_AT = 16;
const HEIGHT_AT = 20;
const HEADER_END = 24;

function isSmallPng(bytes: Buffer): boolean {
  if (bytes.length < HEADER_END) return false;
  if (!bytes.subarray(0, PNG_START.length).equals(PNG_START)) return false;
  if (bytes.toString('latin1', NAME_AT, WIDTH_AT) !== 'IHDR') return false;
  const sides = [bytes.readUInt32BE(WIDTH_AT), bytes.readUInt32BE(HEIGHT_AT)];
  return sides.every((side) => side >= 1 && side <= MOST_SIDE_PIXELS);
}

/** The base64 of a picture sent as a data URL, or undefined when it is not a small PNG, the only kind the app makes. */
export function readPicture(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length > MOST_PICTURE_CHARS) return undefined;
  const base64 = PNG_DATA_URL.exec(value)?.[1];
  if (base64 === undefined || !isSmallPng(Buffer.from(base64, 'base64'))) return undefined;
  return base64;
}
