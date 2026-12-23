import { tuneProblem } from './abc-check.ts';
import type { AiTool } from './ai-route.ts';
import { BUILDER_MARK } from './build-rules.ts';
import { newestTurns, readChat } from './chat-messages.ts';
import type { ChatLimits } from './chat-messages.ts';
import { CHILD_SAFE_RULES } from './child-safe.ts';
import { withoutLinks } from './take-links.ts';

// A tune of two voices and up to 32 bars, with its header, fits well within this.
const MOST_TUNE_CHARACTERS = 4_000;
// The app sends the newest turns only; an AI turn holds its words and its tune.
const CHAT_LIMITS: ChatLimits = { mostMessages: 12, mostLearnerChars: 2_000, mostAiChars: 5_000 };
// Three or four long tunes back: older turns are left out, so a long chat costs no more.
const MOST_CHAT_CHARS = 16_000;
const TUNE_TOKENS = 2_000;
const CODE_FENCE = /```[a-z]*\n?/gi;
// The parts of a tune that hold words, not music: field lines, like `T:Happy`, and texts in quotes.
const WORDS_IN_TUNE = /^[A-Za-z]:.*$|"[^"]*"/gm;

const TUNE_RULES = `${CHILD_SAFE_RULES}

You write short tunes in ABC notation (the ABC 2.1 standard) and chat with the learner about them.
Each answer is one short sentence about the tune, then the whole tune: no other words, no code fences.
The tune starts with these header lines, in this order: X:1, T: a short title, M: the meter, L: the unit note length, Q: the tempo like 1/4=100, and K: the key.
Then write 4 to 32 bars of music, with | between bars.
Use single notes only: no chords, no lyrics, and no chord names in quotes. One voice, unless the learner asks for a second part: then write two voices, each starting with a V:1 or V:2 line.
Write a sharp as ^ before the note (^F) and a flat as _ before it (_B), never # or b.
When the learner asks for a change, like "slower" or "add a second part", change your last tune and write all of it again.
When the learner names a song, like a nursery rhyme, a folk song or a national anthem, write that song's real melody as well as you remember it, with its real title. Never swap a named song for a different tune.
If the learner wants something other than a tune, like clearing the workspace, playing the project, a drawing, or a change to their blocks, write no tune: say in one short sentence that you only make tunes and the Builder can do that, then end with ${BUILDER_MARK} on its own line.`;

/** The ABC tune in a model's words, from its first `X:` line, with code fences left out, and the
 * words before it; or what is wrong with it, in words for the model. The app reads it again with its own reader. */
export function findTune(text: string): { abc: string; answer: string } | { problem: string } {
  const words = text.replace(CODE_FENCE, '');
  const start = words.search(/^X:/m);
  if (start === -1) return { problem: 'there is no tune starting with an X: line' };
  const abc = words.slice(start).trim().replace(WORDS_IN_TUNE, withoutLinks);
  if (abc.length > MOST_TUNE_CHARACTERS) return { problem: 'the tune is too long' };
  const problem = tuneProblem(abc);
  return problem === undefined ? { abc, answer: withoutLinks(words.slice(0, start)) } : { problem };
}

/** `POST /ai/tune` with `{ messages }`, the chat so far, like "a happy tune in C" then "slower": a
 * tune in ABC notation and the words about it, as `{ abc, answer }`. */
export const tuneTool: AiTool = {
  toRequest(body) {
    const chat = readChat(body, CHAT_LIMITS);
    if (chat === undefined) return undefined;
    return {
      system: TUNE_RULES,
      messages: newestTurns(chat, MOST_CHAT_CHARS),
      maxTokens: TUNE_TOKENS,
    };
  },
  toReply(text) {
    if (text.includes(BUILDER_MARK)) {
      const answer = withoutLinks(text.replace(BUILDER_MARK, ''));
      return { status: 200, body: { answer, needsBuilder: true } };
    }
    const found = findTune(text);
    return 'problem' in found ? found : { status: 200, body: found };
  },
};
