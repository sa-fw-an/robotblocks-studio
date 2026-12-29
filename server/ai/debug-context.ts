import { fieldOf, readTrimmedText } from '../json.ts';
import type { JsonValue } from '../json.ts';
import type { AppAction } from './app-actions.ts';
import { readAppActions } from './app-actions.ts';
import { writeBlockList, writeMatches } from './block-list.ts';
import type { BlockSpecs, PluginSpec } from './block-specs.ts';
import { blockSpecsOf, readPlugins, specsFor } from './block-specs.ts';
import { readChat } from './chat-messages.ts';
import type { ChatLimits } from './chat-messages.ts';
import type { ModelMessage } from './model-types.ts';
import { checkProject } from './project-check.ts';
import { allBlocks, readProject } from './project-reader.ts';
import { renderProject } from './render-project.ts';

// The short list of every block, about 10000 characters, with room to grow.
const MOST_GUIDE_CHARACTERS = 40_000;
const MOST_CODE_CHARACTERS = 20_000;
const MOST_ERROR_CHARACTERS = 1_000;
// The app sends the newest turns only; an AI turn may hold a whole program.
const CHAT_LIMITS: ChatLimits = { mostMessages: 12, mostLearnerChars: 2_000, mostAiChars: 12_000 };

/** What the Helper is asked with: the blocks that are on, the project as code and as an outline ('' with no
 * file), its last error, a project to borrow from (or ''), what the check found, and the chat. */
export type DebugContext = {
  specs: BlockSpecs;
  // Every block with its meaning; the same without, as short as can be; and those that best match the question, with their meanings.
  blockList: string;
  guide: string;
  matches: string;
  appActions: AppAction[];
  code: string;
  outline: string;
  error: string;
  borrowCode: string;
  problems: string[];
  usedBlocks: string[];
  chat: ModelMessage[];
};

// The project file, when the app sends one: what the check finds in it, the blocks it uses, and its outline.
function readProjectParts(plugins: readonly PluginSpec[], body: JsonValue | undefined) {
  const project = fieldOf(body, 'project');
  if (project === undefined) {
    return { specs: blockSpecsOf(plugins), problems: [], usedBlocks: [], outline: '' };
  }
  const tree = readProject(project);
  if (tree === undefined) return undefined;
  const specs = specsFor(plugins, tree);
  const used = new Set(tree.flatMap((stack) => allBlocks(stack)).map((block) => block.name));
  const outline = renderProject(specs, tree);
  return { specs, problems: checkProject(specs, tree), usedBlocks: [...used], outline };
}

/** The Helper's context from a body, or undefined when a field is missing, wrong or too long.
 * `project`, `borrowCode`, `plugins` and `appActions` may be left out. */
export function readDebugContext(body: JsonValue | undefined): DebugContext | undefined {
  const guide = readTrimmedText(fieldOf(body, 'guide'), MOST_GUIDE_CHARACTERS);
  const code = readTrimmedText(fieldOf(body, 'code'), MOST_CODE_CHARACTERS);
  const error = readTrimmedText(fieldOf(body, 'error'), MOST_ERROR_CHARACTERS);
  const borrowed = fieldOf(body, 'borrowCode');
  const borrowCode = borrowed === undefined ? '' : readTrimmedText(borrowed, MOST_CODE_CHARACTERS);
  const plugins = readPlugins(body);
  const parts = readProjectParts(plugins, body);
  const chat = readChat(body, CHAT_LIMITS);
  if (guide === undefined || code === undefined || error === undefined) return undefined;
  if (borrowCode === undefined || parts === undefined || chat === undefined) return undefined;
  const appActions = readAppActions(body) ?? [];
  const blocks = {
    // An app from before `plugins` sends only the short list.
    blockList: plugins.length === 0 ? guide : writeBlockList(plugins),
    guide,
    matches: writeMatches(plugins, appActions, latestOf(chat)),
  };
  return { ...blocks, appActions, code, error, borrowCode, ...parts, chat };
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
