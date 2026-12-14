import type { Reply } from '../json.ts';
import type { AiTool } from './ai-route.ts';
import { CHILD_SAFE_RULES } from './child-safe.ts';
import { readText } from './read-input.ts';

const MOST_WISH_CHARACTERS = 300;
// A tune of up to 16 bars, with its header, fits well within this.
const MOST_TUNE_CHARACTERS = 3_000;
const TUNE_TOKENS = 800;
const CODE_FENCE = /```[a-z]*\n?/gi;

const TUNE_RULES = `${CHILD_SAFE_RULES}

You write short tunes in ABC notation (the ABC 2.1 standard) from the learner's description.
Answer with the tune only: no other words, no code fences.
Start with these header lines, in this order: X:1, T: a short title, M: the meter, L: the unit note length, Q: the tempo like 1/4=100, and K: the key.
Then write 4 to 16 bars of music, with | between bars.
Use one voice and single notes only: no chords, no lyrics, and no chord names in quotes.
If the description is not about a tune, write a short happy tune in C instead.`;

const BAD_ANSWER: Reply = { status: 502, body: { error: 'bad-answer' } };

/** The ABC tune in a model's words, from its first `X:` line, with code fences left out. Undefined
 * when there is no tune, no `K:` key line, or it is too long. The app reads it again with its own reader. */
export function findTune(text: string): string | undefined {
  const words = text.replace(CODE_FENCE, '');
  const start = words.search(/^X:/m);
  if (start === -1) return undefined;
  const tune = words.slice(start).trim();
  if (!/^K:/m.test(tune) || tune.length > MOST_TUNE_CHARACTERS) return undefined;
  return tune;
}

/** `POST /ai/tune` with `{ wish }`, like "a happy tune in C": a tune in ABC notation, as `{ abc }`. */
export const tuneTool: AiTool = {
  toRequest(body) {
    const wish = readText(body, 'wish', MOST_WISH_CHARACTERS);
    if (wish === undefined || wish === '') return undefined;
    return { system: TUNE_RULES, messages: [{ role: 'user', text: wish }], maxTokens: TUNE_TOKENS };
  },
  toReply(text) {
    const abc = findTune(text);
    return abc === undefined ? BAD_ANSWER : { status: 200, body: { abc } };
  },
};
