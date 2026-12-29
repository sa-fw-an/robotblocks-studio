import { fieldOf, readTrimmedText } from '../json.ts';
import type { JsonValue } from '../json.ts';
import type { BlockSpecs } from './block-specs.ts';
import { readChat } from './chat-messages.ts';
import type { ChatLimits } from './chat-messages.ts';
import type { Knowledge } from './knowledge.ts';
import { writeReference } from './knowledge.ts';
import type { ModelMessage } from './model-types.ts';
import { checkProject } from './project-check.ts';
import { allBlocks, isProject, readProject } from './project-reader.ts';
import { cutText } from './prompt-text.ts';
import { renderProject } from './render-project.ts';

// The guide lists every block of the app, about 15000 characters, with room to grow.
const MOST_GUIDE_CHARACTERS = 40_000;
const MOST_CODE_CHARACTERS = 20_000;
const MOST_ERROR_CHARACTERS = 1_000;
// The app sends the newest turns only; an AI turn may hold a whole program.
const CHAT_LIMITS: ChatLimits = { mostMessages: 12, mostLearnerChars: 2_000, mostAiChars: 12_000 };
/** How much the reference holds: cards for the blocks the project uses, and documents for the question. */
export type ReferenceSize = { blockCards: number; documents: number };
/** Few enough for a free tier's tokens a minute. */
export const SMALL_REFERENCE: ReferenceSize = { blockCards: 5, documents: 2 };
/** Enough to answer from, like every block a question may be about. */
export const BIG_REFERENCE: ReferenceSize = { blockCards: 12, documents: 6 };

/** What the Helper is asked with: the app's guide, the project as code and as an outline ('' with no
 * file), its last error, a project to borrow from (or ''), what the check found, and the chat. */
export type DebugContext = {
  guide: string;
  code: string;
  outline: string;
  error: string;
  borrowCode: string;
  problems: string[];
  usedBlocks: string[];
  chat: ModelMessage[];
};

// Told in place of the check and the outline of a project too big or too deep to read, so the ask still gets an answer.
const TOO_BIG = {
  problems: ['The project is too big to check.'],
  usedBlocks: [],
  outline:
    'The project has blocks, but it is too big to show here. Say so, and never guess what is in it.',
};

// The project file, when the app sends one: what the check finds in it, the blocks it uses, and its outline.
function readProjectParts(specs: BlockSpecs, body: JsonValue | undefined) {
  const project = fieldOf(body, 'project');
  if (project === undefined) return { problems: [], usedBlocks: [], outline: '' };
  if (!isProject(project)) return undefined;
  const tree = readProject(project);
  if (tree === undefined) return TOO_BIG;
  // In the order they come, so the blocks near the top of the project are carded first.
  const used = new Set(tree.flatMap((stack) => allBlocks(stack)).map((block) => block.name));
  const outline = renderProject(specs, tree);
  return { problems: checkProject(specs, tree), usedBlocks: [...used], outline };
}

/** The Helper's context from a body, or undefined when a field is missing, wrong or too long.
 * `project` and `borrowCode` may be left out. */
export function readDebugContext(
  specs: BlockSpecs,
  body: JsonValue | undefined,
): DebugContext | undefined {
  const guide = readTrimmedText(fieldOf(body, 'guide'), MOST_GUIDE_CHARACTERS);
  const code = readTrimmedText(fieldOf(body, 'code'), MOST_CODE_CHARACTERS);
  const error = fieldOf(body, 'error');
  const borrowed = fieldOf(body, 'borrowCode');
  const borrowCode = borrowed === undefined ? '' : readTrimmedText(borrowed, MOST_CODE_CHARACTERS);
  const parts = readProjectParts(specs, body);
  const chat = readChat(body, CHAT_LIMITS);
  if (guide === undefined || code === undefined || typeof error !== 'string') return undefined;
  if (borrowCode === undefined || parts === undefined || chat === undefined) return undefined;
  return {
    guide,
    code,
    error: cutText(error.trim(), MOST_ERROR_CHARACTERS),
    borrowCode,
    ...parts,
    chat,
  };
}

/** The open project as the model first sees it: its code, or its outline when the app says the code is too long to send, with ''. */
export function shownProject({ code, outline }: DebugContext): {
  project: string;
  isOutline: boolean;
} {
  const isOutline = code === '' && outline !== '';
  return { project: isOutline ? outline : code, isOutline };
}

function latestOf(chat: readonly ModelMessage[]): string {
  return chat.findLast((message) => message.role === 'user')?.text ?? '';
}

/** The learner's newest message. */
export function latestAsk(context: DebugContext): string {
  return latestOf(context.chat);
}

/** The learner's newest message, read from the body again without its project. */
export function readLatestAsk(body: JsonValue | undefined): string {
  return latestOf(readChat(body, CHAT_LIMITS) ?? []);
}

/** The reference for an ask: the cards of the blocks the project uses, then the documents that best
 * match the learner's newest message, each once. */
export function debugReference(
  knowledge: Knowledge,
  context: DebugContext,
  size: ReferenceSize,
): string {
  const used = context.usedBlocks
    .map((name) => knowledge.block(name))
    .filter((card) => card !== undefined)
    .slice(0, size.blockCards);
  const ask = latestAsk(context);
  const asked = ask === '' ? [] : knowledge.search(ask, size.documents);
  const documents = [...used, ...asked.filter((document) => !used.includes(document))];
  return writeReference(documents);
}
