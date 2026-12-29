import { fieldOf } from '../json.ts';
import type { JsonValue } from '../json.ts';
import { BAD_ANSWER, TOO_BIG } from './ai-route.ts';
import type { AiTool } from './ai-route.ts';
import type { BlockSpecs } from './block-specs.ts';
import type { AppAction } from './app-actions.ts';
import { listForPrompt, readAppActions } from './app-actions.ts';
import {
  ADD,
  BUILD_ACTIONS,
  BUILD_RULES,
  NEW_PROJECT,
  ONLY_FIRST_BLOCKS,
  PART_ONLY,
} from './build-rules.ts';
import { SAFE_RULES } from './safe-rules.ts';
import { codeProblem } from './code-check.ts';
import { CODE_CHECK, CODE_RULES, GUIDE_INTRO } from './code-rules.ts';
import type { DebugContext } from './debug-context.ts';
import { debugReference, readDebugContext, shownProject } from './debug-context.ts';
import { fitRequest, guideForUsedPlugins, SMALL_REQUEST, smallerParts } from './debug-fit.ts';
import type { HelperParts, Prompt, RequestSize } from './debug-fit.ts';
import { CAN_DO, STYLE } from './debug-rules.ts';
import { projectChat, splitProgram } from './debug-tool.ts';
import type { Knowledge } from './knowledge.ts';
import type { ModelRequest } from './model-types.ts';
import { shortName } from './prompt-text.ts';
import { withoutLinks } from './take-links.ts';

// Room for a long project, all of it written again, and the list of every block, under the longest prompt sent.
const BIG_REQUEST: RequestSize = { mostTokens: 20_000, leastAnswer: 4_000, mostAnswer: 8_000 };
// Any mark, so one the model made up never shows.
const MARK = /\[\[[^\]\n]*\]\]/g;
const DO = /\[\[\s*do:\s*([^\]\n]*)\]\]/gi;
const TITLE = /\[\[\s*title:\s*([^\]\n]+)\]\]/i;
// A code block that is no program: empty, or a few lines of one. The Builder never shows code in its words.
const LOOSE_CODE = /```[a-z]*\n([\s\S]*?)```/gi;
const LOOSE_LINES =
  'the code block is not a whole program: write every stack as async function stackN(mouse) with its start block. Without a change to the blocks, write no code block';
const NO_DO_LINE =
  'the last line, [[do: ]], is missing. Write [[do: nothing]] only if the app has nothing to do besides the code block';
const REPEATS =
  'the code block writes stacks again that are in the project already, so they would play twice. Write only the new stacks, or the whole program without add. Say only what the code really does';
// The app's code writes this for a block it can't show: a program written again would lose that block.
const HIDDEN_BLOCK = /^\s*\/\/ !/m;

/** How a request shows the project: whether the model sees all of it, and how to write well, which goes first when room is short. */
type Showing = { isWhole: boolean; hasStyle: boolean };

function systemPrompt(sent: HelperParts, showing: Showing, context: BuildContext): string {
  const parts = [
    SAFE_RULES,
    BUILD_RULES,
    showing.isWhole ? '' : PART_ONLY,
    context.isUntouched ? ONLY_FIRST_BLOCKS : '',
    listForPrompt(context.appActions),
    showing.hasStyle ? `${CAN_DO}\n\n${STYLE}` : '',
    CODE_RULES,
    sent.guide === '' ? '' : `${GUIDE_INTRO}\n${sent.guide}`,
    sent.reference === '' ? '' : `REFERENCE about the app's blocks:\n${sent.reference}`,
    CODE_CHECK,
  ];
  return parts.filter((part) => part !== '').join('\n\n');
}

/** What the Builder is asked with: the project and the chat, and what the app can do. */
type BuildContext = DebugContext & { appActions: AppAction[]; isUntouched: boolean };

function readBuildContext(
  specs: BlockSpecs,
  body: JsonValue | undefined,
): BuildContext | undefined {
  const context = readDebugContext(specs, body);
  const appActions = readAppActions(body);
  if (context === undefined || appActions === undefined) return undefined;
  return { ...context, appActions, isUntouched: fieldOf(body, 'isUntouched') === true };
}

/** The request, and whether the model sees the whole project in it, so it may write all of it again. */
type BuildRequest = { request: ModelRequest; isWhole: boolean };

// The whole project counts most here, so everything else that can go does, before any of the project.
function buildRequest(
  knowledge: Knowledge,
  context: BuildContext,
  size: RequestSize,
): BuildRequest {
  const canRewrite = !HIDDEN_BLOCK.test(context.code) && !shownProject(context).isOutline;
  const promptOf = (sent: HelperParts, showing: Showing): Prompt => ({
    system: systemPrompt(sent, showing, context),
    messages: projectChat(context, sent),
  });
  const all: HelperParts = {
    ...shownProject(context),
    reference: debugReference(knowledge, context),
    guide: context.guide,
    borrowCode: '',
    chat: context.chat,
  };
  const noReference = { ...all, reference: '' };
  const usedGuide = {
    ...noReference,
    guide: guideForUsedPlugins(context.guide, context.usedBlocks),
  };
  const full = { isWhole: canRewrite, hasStyle: true };
  const plain = { isWhole: canRewrite, hasStyle: false };
  const whole = [
    promptOf(noReference, full),
    promptOf(usedGuide, full),
    promptOf(usedGuide, plain),
    promptOf({ ...usedGuide, chat: context.chat.slice(-1) }, plain),
    promptOf({ ...usedGuide, guide: '', chat: context.chat.slice(-1) }, plain),
  ];
  const cut = smallerParts(all, context)
    .slice(1)
    .map((sent) => promptOf(sent, { isWhole: false, hasStyle: false }));
  const request = fitRequest([promptOf(all, full), ...whole, ...cut], size);
  const isWhole = !request.system.includes(PART_ONLY);
  return { request, isWhole };
}

/** What the model's words ask the app to do: the words to show, the program, if any, whether it goes
 * beside the project's blocks, the actions by name, and the project's new title, if any. */
export type BuildPlan = {
  answer: string;
  code?: string;
  isAdded: boolean;
  actions: string[];
  title?: string;
};

/** Reads the marks and the program out of the model's words. A name that is no action of the app is left out. */
export function readPlan(text: string, appActions: readonly AppAction[]): BuildPlan {
  const { answer, code } = splitProgram(text);
  const asked = [...answer.matchAll(DO)].flatMap((found) =>
    (found[1] ?? '').split(',').map((name) => name.trim()),
  );
  const names = [...BUILD_ACTIONS, ...appActions.map(({ name }) => name)];
  const title = TITLE.exec(answer)?.[1];
  return {
    answer: withoutLinks(answer.replace(LOOSE_CODE, '').replace(MARK, '')).trim(),
    isAdded: asked.includes(ADD),
    actions: names.filter((name) => asked.includes(name)),
    ...(code === undefined ? {} : { code }),
    ...(title === undefined ? {} : { title: shortName(title) }),
  };
}

// Each stack of a program without its name and spaces, so the same blocks always read the same.
function stackBodies(code: string): string[] {
  return code
    .split(/async function \w+/)
    .slice(1)
    .map((body) => body.replace(/\s/g, ''));
}

// True when new stacks repeat ones already in the project: a model may copy it all instead of adding to it.
function repeatsProject(plan: BuildPlan, body: JsonValue | undefined): boolean {
  const code = fieldOf(body, 'code');
  if (plan.code === undefined || !plan.isAdded || typeof code !== 'string') return false;
  const isStartingEmpty = plan.actions.includes('clear') || plan.actions.includes(NEW_PROJECT);
  const inProject = stackBodies(code);
  return !isStartingEmpty && stackBodies(plan.code).some((stack) => inProject.includes(stack));
}

// What is wrong with the answer itself, in words for the model, before asking if its program may go in.
function answerProblem(text: string, { code }: BuildPlan): string | undefined {
  if (code !== undefined) {
    const problem = codeProblem(code);
    if (problem !== undefined) return problem;
  } else if ([...text.matchAll(LOOSE_CODE)].some((found) => found[1]?.includes('mouse.'))) {
    return LOOSE_LINES;
  }
  // Without its last line the model may say it did something that nobody did.
  return text.search(DO) === -1 ? NO_DO_LINE : undefined;
}

/** `POST /ai/build`: the Builder's chat. The body and reply fields are listed in server/ai/README.md. */
export function makeBuildTool(specs: BlockSpecs, knowledge: Knowledge): AiTool {
  const makeRequest = (body: JsonValue | undefined, size: RequestSize) => {
    const context = readBuildContext(specs, body);
    return context === undefined ? undefined : buildRequest(knowledge, context, size);
  };
  // A program written with only a part of the project in sight would lose the rest, so it is only ever added.
  const isUnsafeRewrite = (plan: BuildPlan, body: JsonValue | undefined, isSmall: boolean) => {
    const isStartingEmpty = plan.actions.includes('clear') || plan.actions.includes(NEW_PROJECT);
    if (plan.code === undefined || plan.isAdded || isStartingEmpty) return false;
    return makeRequest(body, isSmall ? SMALL_REQUEST : BIG_REQUEST)?.isWhole !== true;
  };
  const planOf = (text: string, body: JsonValue | undefined) =>
    readPlan(text, readAppActions(body) ?? []);
  return {
    toRequest: (body) => makeRequest(body, BIG_REQUEST)?.request,
    toSmallRequest: (body) => makeRequest(body, SMALL_REQUEST)?.request,
    toReply(text, body, isSmall = false) {
      const plan = planOf(text, body);
      const problem = answerProblem(text, plan);
      if (problem !== undefined) return { problem };
      if (repeatsProject(plan, body)) return { problem: REPEATS };
      if (isUnsafeRewrite(plan, body, isSmall)) return { problem: PART_ONLY };
      return { status: 200, body: plan };
    },
    toReplyAnyway(text, body, isSmall = false) {
      const plan = planOf(text, body);
      if (repeatsProject(plan, body)) return BAD_ANSWER;
      return isUnsafeRewrite(plan, body, isSmall) ? TOO_BIG : { status: 200, body: plan };
    },
  };
}
