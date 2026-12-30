import { fieldOf, readTrimmedText } from '../json.ts';
import type { JsonValue } from '../json.ts';
import type { AppAction } from './app-actions.ts';
import { readAppActions } from './app-actions.ts';
import { writeBlockList, writeMatches } from './block-list.ts';
import type { BlockSpecs, PluginSpec, PluginWords } from './block-specs.ts';
import { blockSpecsOf, readOffPlugins, readPlugins, specsFor } from './block-specs.ts';
import { readChat } from './chat-messages.ts';
import type { ChatLimits } from './chat-messages.ts';
import type { ModelMessage } from './model-types.ts';
import type { IsOn } from './code-rules.ts';
import { newestAsk, readLanguage } from './newest-ask.ts';
import { checkProject } from './project-check.ts';
import { allBlocks, isProject, readProject } from './project-reader.ts';
import { cutText } from './prompt-text.ts';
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
  offPlugins: PluginWords[];
  isOn: IsOn;
  appActions: AppAction[];
  code: string;
  outline: string;
  error: string;
  borrowCode: string;
  problems: string[];
  usedBlocks: string[];
  chat: ModelMessage[];
  // What the learner asked last, and the name of the app's language, or ''.
  ask: string;
  language: string;
};

// Told in place of the check and the outline of a project too big or too deep to read, so the ask still gets an answer.
const TOO_BIG = {
  problems: ['The project is too big to check.'],
  usedBlocks: [],
  outline:
    'The project has blocks, but it is too big to show here. Say so, and never guess what is in it.',
};

// The project file, when the app sends one: what the check finds in it, the blocks it uses, and its outline.
function readProjectParts(plugins: readonly PluginSpec[], body: JsonValue | undefined) {
  const project = fieldOf(body, 'project');
  if (project === undefined) {
    return { specs: blockSpecsOf(plugins), problems: [], usedBlocks: [], outline: '' };
  }
  if (!isProject(project)) return undefined;
  const tree = readProject(project);
  if (tree === undefined) return { specs: blockSpecsOf(plugins), ...TOO_BIG };
  const specs = specsFor(plugins, tree);
  const used = new Set(tree.flatMap((stack) => allBlocks(stack)).map((block) => block.name));
  const outline = renderProject(specs, tree);
  return { specs, problems: checkProject(specs, tree), usedBlocks: [...used], outline };
}

/** The context of a question from a body, or undefined when a field is missing, wrong or too long. `project`,
 * `borrowCode`, `plugins`, `offPlugins`, `appActions` and `language` may be left out. Only the Builder `canOpen` tools. */
export function readDebugContext(
  body: JsonValue | undefined,
  canOpen: boolean,
): DebugContext | undefined {
  const guide = readTrimmedText(fieldOf(body, 'guide'), MOST_GUIDE_CHARACTERS);
  const code = readTrimmedText(fieldOf(body, 'code'), MOST_CODE_CHARACTERS);
  const error = fieldOf(body, 'error');
  const borrowed = fieldOf(body, 'borrowCode');
  const borrowCode = borrowed === undefined ? '' : readTrimmedText(borrowed, MOST_CODE_CHARACTERS);
  const plugins = readPlugins(body);
  const parts = readProjectParts(plugins, body);
  const chat = readChat(body, CHAT_LIMITS);
  if (guide === undefined || code === undefined || typeof error !== 'string') return undefined;
  if (borrowCode === undefined || parts === undefined || chat === undefined) return undefined;
  const appActions = readAppActions(body) ?? [];
  const ask = newestAsk(body, chat);
  const blocks = {
    // An app from before `plugins` sends only the short list.
    blockList: plugins.length === 0 ? guide : writeBlockList(plugins),
    guide,
    matches: writeMatches(plugins, appActions, { question: ask, canOpen }),
    offPlugins: readOffPlugins(body),
    // With no list, as from an older app, every plugin may be on.
    isOn: (name: string) => plugins.length === 0 || plugins.some((plugin) => plugin.name === name),
  };
  const asked = { ask, language: readLanguage(body), chat };
  return {
    ...blocks,
    appActions,
    code,
    error: cutText(error.trim(), MOST_ERROR_CHARACTERS),
    borrowCode,
    ...parts,
    ...asked,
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

/** The learner's newest message, read from the body again without its project. */
export function readNewestAsk(body: JsonValue | undefined): string {
  return newestAsk(body, readChat(body, CHAT_LIMITS) ?? []);
}
