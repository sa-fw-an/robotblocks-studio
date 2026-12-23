import { fieldOf, readTrimmedText } from '../json.ts';
import { MOST_NAME_CHARS } from './room-limits.ts';

// Line breaks and other controls, and the marks that turn the direction of the words around a name.
const UNWANTED = /[\p{Cc}\p{Zl}\p{Zp}\p{Bidi_Control}]/gu;
// What draws nothing by itself: spaces, joiners, fillers, accents with no letter, and the empty braille pattern.
const INVISIBLE = /[\p{C}\p{Z}\p{M}\p{Default_Ignorable_Code_Point}\u2800]/gu;

/** The name a caller sent, or undefined when it can't be used. Joiners stay, since Indic scripts and emoji need them. */
export function readName(body: unknown): string | undefined {
  const sent = fieldOf(body, 'name');
  if (typeof sent !== 'string') return undefined;
  const name = readTrimmedText(sent.replace(UNWANTED, ''), MOST_NAME_CHARS);
  return name === undefined || name.replace(INVISIBLE, '') === '' ? undefined : name;
}
