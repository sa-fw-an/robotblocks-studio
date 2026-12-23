import { unzipSync } from 'fflate';

/** A MusicXML file's score as XML text, or the text key of what is wrong with the file. */
export type ScoreText = { text: string } | { problem: string };

// A compressed MusicXML file (.mxl) is a zip file, which starts with the bytes "PK", 3 and 4.
const ZIP_START = [0x50, 0x4b, 0x03, 0x04];
// The zip's list of what it holds; its first rootfile is the score (MusicXML's compressed format).
const CONTAINER = 'META-INF/container.xml';
const UTF16_LITTLE_END = [0xff, 0xfe];
const UTF16_BIG_END = [0xfe, 0xff];

function startsWith(bytes: Uint8Array, start: readonly number[]): boolean {
  return start.every((byte, index) => bytes[index] === byte);
}

// Most files are UTF-8; some notation programs write UTF-16, which starts with a byte order mark.
function decodeText(bytes: Uint8Array): string {
  if (startsWith(bytes, UTF16_LITTLE_END)) return new TextDecoder('utf-16le').decode(bytes);
  if (startsWith(bytes, UTF16_BIG_END)) return new TextDecoder('utf-16be').decode(bytes);
  return new TextDecoder().decode(bytes);
}

// A whole symphony is under 100 MB of text. Anything bigger is left packed, so a small zip that
// unpacks to gigabytes never fills the memory.
const LARGEST_UNPACKED_BYTES = 100_000_000;

// The zip is the user's own file, so a broken one is said kindly, not thrown.
function unzipFile(bytes: Uint8Array, path: string): Uint8Array | undefined {
  try {
    const files = unzipSync(bytes, {
      filter: (file) => file.name === path && file.originalSize <= LARGEST_UNPACKED_BYTES,
    });
    return Object.values(files)[0];
  } catch {
    return undefined;
  }
}

function rootfilePath(bytes: Uint8Array): string | undefined {
  const container = unzipFile(bytes, CONTAINER);
  if (container === undefined) return undefined;
  const document = new DOMParser().parseFromString(decodeText(container), 'application/xml');
  return document.getElementsByTagName('rootfile')[0]?.getAttribute('full-path') ?? undefined;
}

/** The score's XML text: the file itself, or from a compressed file (.mxl), the score it holds. */
export function scoreText(bytes: Uint8Array): ScoreText {
  if (!startsWith(bytes, ZIP_START)) return { text: decodeText(bytes) };
  const path = rootfilePath(bytes);
  const score = path === undefined ? undefined : unzipFile(bytes, path);
  return score === undefined ? { problem: 'brokenMxl' } : { text: decodeText(score) };
}
