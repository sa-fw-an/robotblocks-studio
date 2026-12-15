import { fieldOf, readTrimmedText } from '../json.ts';
import type { JsonValue } from '../json.ts';
import type { Moment } from './planet-versions.ts';

const MOST_TITLE_CHARS = 80;
const MOST_DESCRIPTION_CHARS = 1000;
// A short line, like "Added a second voice", the way a version is named in Time travel.
const MOST_MESSAGE_CHARS = 100;
const MOST_TAGS = 5;
// A tag is one short word of letters, numbers and dashes, in any language, like `drums` or `ritmo`.
const TAG = /^[\p{L}\p{N}-]{1,24}$/u;
// The save file, with its sounds and pictures. As base64 it grows by a third, and the whole body may be 5 MB.
const MOST_FILE_BYTES = 3_000_000;
// Every save file is a zip file, and every zip file starts with these two bytes.
const ZIP_START = [0x50, 0x4b];
const PNG_DATA_URL_START = 'data:image/png;base64,';
// About 110 KB of picture: enough for a small thumbnail, and a page of them stays quick to load.
const MOST_THUMBNAIL_CHARS = 150_000;
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;
// Every PNG file starts with these eight bytes.
const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
// Owner keys are 43 characters; anything far longer is not a key.
const MOST_KEY_CHARS = 200;

/** What the app sends to publish or update a project, once checked. `file` is the project's save file. */
export type Entry = {
  title: string;
  description: string;
  tags: string[];
  file: Uint8Array;
  thumbnail: string | null;
};

/** A checked value, or the error code to answer with. */
export type Checked<Value> = { isOk: true; value: Value } | { isOk: false; error: string };

type JsonObject = { [key: string]: JsonValue };

function isObject(value: JsonValue | undefined): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function fail(error: string): { isOk: false; error: string } {
  return { isOk: false, error };
}

/** The tag in lower case, or undefined when it is not one short word. */
export function readTag(text: string): string | undefined {
  const tag = text.trim().toLowerCase();
  return TAG.test(tag) ? tag : undefined;
}

function readTags(value: JsonValue | undefined): string[] | undefined {
  if (!Array.isArray(value) || value.length > MOST_TAGS) return undefined;
  const tags: string[] = [];
  for (const item of value) {
    const tag = typeof item === 'string' ? readTag(item) : undefined;
    if (tag === undefined) return undefined;
    if (!tags.includes(tag)) tags.push(tag);
  }
  return tags;
}

function readBase64(text: string): Buffer | undefined {
  return BASE64.test(text) ? Buffer.from(text, 'base64') : undefined;
}

// Only the size and the zip start are checked here. The app checks the rest when it opens the file.
function readFile(value: JsonValue | undefined): Uint8Array | undefined {
  if (typeof value !== 'string') return undefined;
  const bytes = readBase64(value);
  if (bytes === undefined || bytes.length > MOST_FILE_BYTES) return undefined;
  return ZIP_START.every((byte, index) => bytes[index] === byte) ? bytes : undefined;
}

// A small PNG picture as a data URL: its type is checked from its bytes, not only its name.
function isPngThumbnail(text: string): boolean {
  if (!text.startsWith(PNG_DATA_URL_START) || text.length > MOST_THUMBNAIL_CHARS) return false;
  const bytes = readBase64(text.slice(PNG_DATA_URL_START.length));
  return bytes !== undefined && PNG_SIGNATURE.every((byte, index) => bytes[index] === byte);
}

function readThumbnail(value: JsonValue | undefined): string | null | undefined {
  if (value === undefined || value === null) return null;
  return typeof value === 'string' && isPngThumbnail(value) ? value : undefined;
}

// The save file and its picture, which both a new project and a new version send.
function readFileAndPicture(body: JsonObject): Checked<Pick<Entry, 'file' | 'thumbnail'>> {
  const file = readFile(body.file);
  if (file === undefined) return fail('bad-file');
  const thumbnail = readThumbnail(body.thumbnail);
  if (thumbnail === undefined) return fail('bad-thumbnail');
  return { isOk: true, value: { file, thumbnail } };
}

/** Checks a body that publishes or updates a project. Each part has its own error code, so the app can say which is wrong. */
export function readEntry(body: JsonValue | undefined): Checked<Entry> {
  if (!isObject(body)) return fail('bad-body');
  const title = readTrimmedText(body.title, MOST_TITLE_CHARS);
  if (title === undefined || title === '') return fail('bad-title');
  const description = readTrimmedText(body.description ?? '', MOST_DESCRIPTION_CHARS);
  if (description === undefined) return fail('bad-description');
  const tags = readTags(body.tags ?? []);
  if (tags === undefined) return fail('bad-tags');
  const saved = readFileAndPicture(body);
  if (!saved.isOk) return saved;
  return { isOk: true, value: { title, description, tags, ...saved.value } };
}

/** Checks a body that saves a new version: a short message, the save file and its picture. */
export function readMoment(body: JsonValue | undefined): Checked<Moment> {
  if (!isObject(body)) return fail('bad-body');
  const message = readTrimmedText(body.message, MOST_MESSAGE_CHARS);
  if (message === undefined || message === '') return fail('bad-message');
  const saved = readFileAndPicture(body);
  if (!saved.isOk) return saved;
  return { isOk: true, value: { message, ...saved.value } };
}

/** A string field of the body, like the owner key, or undefined when it is missing or too long. */
export function readKey(body: JsonValue | undefined, field: string): string | undefined {
  const key = fieldOf(body, field);
  return typeof key === 'string' && key.length > 0 && key.length <= MOST_KEY_CHARS
    ? key
    : undefined;
}
