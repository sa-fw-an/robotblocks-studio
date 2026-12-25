import { httpError } from '../lib/http-error.ts';
import { textField } from '../lib/request-fields.ts';

/** What a playlist says of itself. The description may be empty. */
export type PlaylistWords = { name: string; description: string };

// Each a little more than the app's own boxes take.
const MOST_NAME_CHARS = 100;
const MOST_DESCRIPTION_CHARS = 500;
const SPACES = /[\s\p{Cc}]+/gu;
// A name of only invisible signs would look like no name at all.
const SOMETHING_TO_SEE = /[\p{L}\p{N}\p{P}\p{S}]/u;

/** Reads a playlist's name and description from a body. Throws 400 when one is too long, or there is no name. */
export function readPlaylistWords(body: unknown): PlaylistWords {
  const typedName = textField(body, 'name') ?? '';
  const description = (textField(body, 'description') ?? '').trim();
  if (typedName.length > MOST_NAME_CHARS || description.length > MOST_DESCRIPTION_CHARS) {
    throw httpError(400, 'too-long');
  }
  const name = typedName.replace(SPACES, ' ').trim();
  if (!SOMETHING_TO_SEE.test(name)) throw httpError(400, 'no-name');
  return { name, description };
}
