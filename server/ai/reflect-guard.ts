import { fieldOf } from '../json.ts';
import type { ModelTurn } from './reflect-types.ts';
import { ENGAGEMENTS } from './reflect-types.ts';
import { withoutLinks } from './take-links.ts';

// Long enough for any question a learner will read, short enough to catch a model that started lecturing.
const MOST_TURN_CHARACTERS = 200;
// Every line break a turn could slip in: a second line in the prompt is where instructions sit.
const LINE_BREAKS = [
  '\n',
  '\r',
  '\v',
  '\f',
  '\u001c',
  '\u001d',
  '\u001e',
  '\u0085',
  '\u2028',
  '\u2029',
];
const LETTER = /\p{L}/u;
const SPACE_CODE = 32;
const DELETE_CODE = 127;
const LAST_C1_CODE = 159;

function hasCharacter(text: string, isWanted: (character: string) => boolean): boolean {
  for (const character of text) {
    if (isWanted(character)) return true;
  }
  return false;
}

// Control characters, DEL and the C1 range, and the two Unicode line breaks: a saved line never needs them.
function isControl(character: string): boolean {
  const code = character.codePointAt(0) ?? 0;
  const isC1 = code >= DELETE_CODE && code <= LAST_C1_CODE;
  return code < SPACE_CODE || isC1 || character === '\u2028' || character === '\u2029';
}

/** Why a turn may not reach the learner, or undefined when it may: it needs a letter, and must be short
 * and one line. It reads no words, so it holds in every language; a good question is the model's job. */
export function turnProblem(text: string): string | undefined {
  const trimmed = text.trim();
  if (trimmed === '') return 'empty';
  if (!LETTER.test(trimmed)) return 'no words';
  if (trimmed.length > MOST_TURN_CHARACTERS) return 'too long';
  if (hasCharacter(trimmed, (character) => LINE_BREAKS.includes(character))) {
    return 'more than one line';
  }
  return undefined;
}

/** Whether the learner's line about next time, from an earlier talk, is clean enough to bring up:
 * not blank and no control characters. Whether the words fit is the model's call. */
export function isCarriedLineUsable(text: string): boolean {
  const trimmed = text.trim();
  return trimmed !== '' && !hasCharacter(trimmed, isControl);
}

const MODEL_TURN_FIELDS = [
  'text',
  'isOpen',
  'asksAboutPeople',
  'engagement',
  'learnerWantsStop',
  'learnerWantsMore',
  'flagOwnTurn',
];

// The JSON object in the model's words: a model may wrap it in a code fence or a sentence.
function parseObject(text: string): unknown {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end < start) return undefined;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    // Broken JSON is a reply of the wrong shape, like any other.
    return undefined;
  }
}

// The model's five yes-or-no reads, or undefined when any is not true or false.
function readFlags(raw: object) {
  const flags = {
    isOpen: fieldOf(raw, 'isOpen'),
    asksAboutPeople: fieldOf(raw, 'asksAboutPeople'),
    learnerWantsStop: fieldOf(raw, 'learnerWantsStop'),
    learnerWantsMore: fieldOf(raw, 'learnerWantsMore'),
    flagOwnTurn: fieldOf(raw, 'flagOwnTurn'),
  };
  const { isOpen, asksAboutPeople, learnerWantsStop, learnerWantsMore, flagOwnTurn } = flags;
  if (typeof isOpen !== 'boolean' || typeof asksAboutPeople !== 'boolean') return undefined;
  if (typeof learnerWantsStop !== 'boolean' || typeof learnerWantsMore !== 'boolean')
    return undefined;
  if (typeof flagOwnTurn !== 'boolean') return undefined;
  return { isOpen, asksAboutPeople, learnerWantsStop, learnerWantsMore, flagOwnTurn };
}

/** The model's turn, or undefined unless its reply is exactly the agreed object: every field, of
 * its type, and no others. A reply of the wrong shape never reaches the learner. */
export function readModelTurn(reply: string): ModelTurn | undefined {
  const raw = parseObject(reply);
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return undefined;
  if (Object.keys(raw).sort().join() !== [...MODEL_TURN_FIELDS].sort().join()) return undefined;
  const text = fieldOf(raw, 'text');
  const engagement = ENGAGEMENTS.find((known) => known === fieldOf(raw, 'engagement'));
  const flags = readFlags(raw);
  if (typeof text !== 'string' || text.trim() === '') return undefined;
  if (engagement === undefined || flags === undefined) return undefined;
  return { text: withoutLinks(text), engagement, ...flags };
}
