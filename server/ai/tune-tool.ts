import { fieldOf, readTrimmedText } from '../json.ts';
import { tuneProblem } from './abc-check.ts';
import type { AiTool } from './ai-route.ts';
import { CHILD_SAFE_RULES } from './child-safe.ts';

// The same as the app's question box, which every AI tool shares.
const MOST_WISH_CHARACTERS = 500;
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
Write a sharp as ^ before the note (^F) and a flat as _ before it (_B), never # or b.
If the description is not about a tune, write a short happy tune in C instead.`;

/** The ABC tune in a model's words, from its first `X:` line, with code fences left out; or what is
 * wrong with it, in words for the model. The app reads it again with its own reader. */
export function findTune(text: string): { abc: string } | { problem: string } {
  const words = text.replace(CODE_FENCE, '');
  const start = words.search(/^X:/m);
  if (start === -1) return { problem: 'there is no tune starting with an X: line' };
  const abc = words.slice(start).trim();
  if (abc.length > MOST_TUNE_CHARACTERS) return { problem: 'the tune is too long' };
  const problem = tuneProblem(abc);
  return problem === undefined ? { abc } : { problem };
}

/** `POST /ai/tune` with `{ wish }`, like "a happy tune in C": a tune in ABC notation, as `{ abc }`. */
export const tuneTool: AiTool = {
  toRequest(body) {
    const wish = readTrimmedText(fieldOf(body, 'wish'), MOST_WISH_CHARACTERS);
    if (wish === undefined || wish === '') return undefined;
    return { system: TUNE_RULES, messages: [{ role: 'user', text: wish }], maxTokens: TUNE_TOKENS };
  },
  toReply(text) {
    const found = findTune(text);
    return 'problem' in found ? found : { status: 200, body: { abc: found.abc } };
  },
};
