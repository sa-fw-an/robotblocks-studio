import type { DebugContext } from './debug-context.ts';
import type { ModelMessage, ModelRequest } from './model-types.ts';

/** The most tokens a Helper request may count, its answer limit included. Groq's free tier refuses
 * (413) one over 8000 a minute; 1000 stay spare, as the count here is an estimate. */
export const MOST_REQUEST_TOKENS = 7_000;
// About 3.6 for these prompts, of English, code and lists of notes; rounded down, so the estimate runs high.
const CHARACTERS_PER_TOKEN = 3.5;
/** How big a request may be, its answer limit included, and the least and most room its answer gets. */
export type RequestSize = { mostTokens: number; leastAnswer: number; mostAnswer: number };

/** A size every provider takes. The answer has room for a whole program, like a song of 60 notes, after a little thinking. */
export const SMALL_REQUEST: RequestSize = {
  mostTokens: MOST_REQUEST_TOKENS,
  leastAnswer: 2_000,
  mostAnswer: 4_000,
};
/** Room for a long project, all of it written again, and for the list of every block with its meaning, which
 * takes 15000 to 17000 tokens of it. */
export const BIG_REQUEST: RequestSize = {
  mostTokens: 36_000,
  leastAnswer: 4_000,
  mostAnswer: 8_000,
};
// A shortened project keeps each stack's heading and first lines, for its first stacks.
const SHORT_STACK_LINES = 4;
const SHORT_PROJECT_STACKS = 8;
// Far longer than a line of any real program: a project from outside may hold one line of a million letters.
const MOST_LINE_CHARS = 200;
// How many matching blocks stay when even the newest message alone leaves no room for all of them.
const FEW_MATCHES = 3;
const CUT = '\n… (cut here)';
// A slot's list of choices in the guide, like |'minor'|'dorian'|…, after its first choice.
const MORE_CHOICES = /(?:\|'[^']*')+(?:\|…)?/g;

/** What a request about the project holds, each part a text that can be made smaller or left out ('').
 * The project is code or an outline of its blocks; `matches` are the blocks and tools that best match the question. */
export type HelperParts = {
  project: string;
  isOutline: boolean;
  guide: string;
  offPlugins: string;
  matches: string;
  actions: string;
  tools: string;
  examples: string;
  borrowCode: string;
  chat: ModelMessage[];
};

/** A request before its answer limit is chosen. */
export type Prompt = Pick<ModelRequest, 'system' | 'messages'>;

function shortStack(stack: string): string {
  const lines = stack.split('\n').map((line) => line.slice(0, MOST_LINE_CHARS));
  // The heading, like `Stack 2 (an action, run by a do block):`, and the lines under it.
  const kept = 1 + SHORT_STACK_LINES;
  if (lines.length <= kept) return lines.join('\n');
  return [...lines.slice(0, kept), `  … and ${String(lines.length - kept)} more lines`].join('\n');
}

/** A project, as code or an outline, with each stack cut to its first lines, and only its first stacks.
 * Stacks are split by a blank line, as both are written. */
export function shortenProject(project: string): string {
  const stacks = project.split('\n\n');
  const shown = stacks.slice(0, SHORT_PROJECT_STACKS).map(shortStack);
  const hidden = stacks.length - SHORT_PROJECT_STACKS;
  if (hidden > 0) shown.push(`… and ${String(hidden)} more stacks`);
  return shown.join('\n\n');
}

/** The guide's groups for the plugins the project uses, like `## music`, each slot with its first choice only. */
export function guideForUsedPlugins(guide: string, usedBlocks: readonly string[]): string {
  const plugins = new Set(usedBlocks.map((name) => `## ${name.split('.')[0] ?? name}`));
  const groups = guide.split(/\n(?=## )/);
  const used = groups.filter((group) => plugins.has(group.split('\n')[0] ?? ''));
  return used.join('\n').replace(MORE_CHOICES, '');
}

/** The parts, then smaller and smaller, so what matters least for the question goes first. */
export function smallerParts(
  whole: HelperParts,
  context: DebugContext,
): [HelperParts, ...HelperParts[]] {
  const outline =
    context.outline === '' ? whole : { ...whole, project: context.outline, isOutline: true };
  const short = { ...outline, project: shortenProject(outline.project) };
  const usedGuide = { ...short, guide: guideForUsedPlugins(whole.guide, context.usedBlocks) };
  const noGuide = {
    ...usedGuide,
    guide: '',
    offPlugins: '',
    borrowCode: shortenProject(whole.borrowCode),
  };
  const newestOnly = { ...noGuide, chat: whole.chat.slice(-1) };
  const fewMatches = {
    ...newestOnly,
    matches: whole.matches.split('\n').slice(0, FEW_MATCHES).join('\n'),
  };
  return [whole, outline, short, usedGuide, noGuide, newestOnly, fewMatches];
}

function promptTokens(prompt: Prompt): number {
  const characters = prompt.messages.reduce(
    (sum, message) => sum + message.text.length,
    prompt.system.length,
  );
  return Math.ceil(characters / CHARACTERS_PER_TOKEN);
}

/** The tokens a request counts for, as a provider like Groq counts them: its words and its answer limit. */
export function requestTokens(request: ModelRequest): number {
  return promptTokens(request) + request.maxTokens;
}

// Cuts the end of the first message, the one about the project, until the whole prompt fits.
function cutToFit(prompt: Prompt, size: RequestSize): Prompt {
  const tooMany = promptTokens(prompt) + size.leastAnswer - size.mostTokens;
  const [project, ...chat] = prompt.messages;
  if (tooMany <= 0 || project === undefined) return prompt;
  const cutChars = Math.ceil(tooMany * CHARACTERS_PER_TOKEN) + CUT.length;
  const kept = project.text.slice(0, Math.max(0, project.text.length - cutChars));
  return { ...prompt, messages: [{ ...project, text: `${kept}${CUT}` }, ...chat] };
}

/** The first prompt that fits with room for a whole program, or else the last and smallest, cut to
 * fit and never refused. Its answer limit is the room left, up to the size's most. */
export function fitRequest(
  prompts: readonly [Prompt, ...Prompt[]],
  size: RequestSize = SMALL_REQUEST,
): ModelRequest {
  const { mostTokens, leastAnswer, mostAnswer } = size;
  const fits = (prompt: Prompt) => promptTokens(prompt) + leastAnswer <= mostTokens;
  const chosen = prompts.find(fits) ?? cutToFit(prompts.at(-1) ?? prompts[0], size);
  const room = mostTokens - promptTokens(chosen);
  const maxTokens = Math.min(mostAnswer, Math.max(leastAnswer, room));
  return { ...chosen, maxTokens };
}
