import { fieldOf } from '../json.ts';
import type { JsonValue } from '../json.ts';
import { writeOffPlugins } from './block-list.ts';
import { readPlugins, topMethodsOf } from './block-specs.ts';
import { BAD_ANSWER, TOO_BIG } from './ai-route.ts';
import type { AiTool } from './ai-route.ts';
import type { AppAction } from './app-actions.ts';
import { readAppActions, writeActions } from './app-actions.ts';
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
import { codeCheck, codeRules, GUIDE_INTRO } from './code-rules.ts';
import { craftRules, songCheck, songExample } from './craft-rules.ts';
import type { DebugContext } from './debug-context.ts';
import { readDebugContext, shownProject } from './debug-context.ts';
import {
  BIG_REQUEST,
  fitRequest,
  guideForUsedPlugins,
  SMALL_REQUEST,
  smallerParts,
} from './debug-fit.ts';
import type { HelperParts, Prompt, RequestSize } from './debug-fit.ts';
import { CAN_DO, HONEST, OFF_PLUGINS, STYLE } from './debug-rules.ts';
import { projectChat, splitProgram } from './debug-tool.ts';
import type { Example } from './examples.ts';
import { quoteExamples } from './examples.ts';
import type { ModelRequest } from './model-types.ts';
import { shortName } from './prompt-text.ts';
import { withoutLinks } from './take-links.ts';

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
const HIDDEN_BLOCK = /^[ \t]*\/\/ !/m;

/** How a request shows the project: whether the model sees all of it, and how to write well, which goes first when room is short. */
type Showing = { isWhole: boolean; hasStyle: boolean };

function systemPrompt(sent: HelperParts, showing: Showing, context: BuildContext): string {
  const { isOn } = context;
  const parts = [
    SAFE_RULES,
    BUILD_RULES,
    showing.isWhole ? '' : PART_ONLY,
    context.isUntouched ? ONLY_FIRST_BLOCKS : '',
    CAN_DO,
    showing.hasStyle ? `${STYLE}\n\n${craftRules(isOn)}` : '',
    codeRules(isOn),
    showing.hasStyle ? songExample(isOn) : '',
    sent.guide === '' ? '' : GUIDE_INTRO,
    codeCheck(isOn),
    showing.hasStyle ? songCheck(isOn) : '',
    HONEST,
    sent.offPlugins === '' ? '' : OFF_PLUGINS,
  ];
  return parts.filter((part) => part !== '').join('\n\n');
}

/** What the Builder is asked with: the project and the chat, and what the app can do. */
type BuildContext = DebugContext & { isUntouched: boolean };

function readBuildContext(body: JsonValue | undefined): BuildContext | undefined {
  const context = readDebugContext(body, true);
  if (context === undefined || readAppActions(body) === undefined) return undefined;
  return { ...context, isUntouched: fieldOf(body, 'isUntouched') === true };
}

/** The request, and whether the model sees the whole project in it, so it may write all of it again. */
type BuildRequest = { request: ModelRequest; isWhole: boolean };

// All the Builder may be told, then without examples, then with the short list of blocks.
function builderParts(examples: readonly Example[], context: BuildContext) {
  const short: HelperParts = {
    ...shownProject(context),
    guide: context.guide,
    offPlugins: writeOffPlugins(context.offPlugins, false),
    matches: context.matches,
    actions: writeActions(context.appActions, false),
    tools: '',
    examples: '',
    borrowCode: '',
    chat: context.chat,
  };
  const noExamples: HelperParts = {
    ...short,
    guide: context.blockList,
    offPlugins: writeOffPlugins(context.offPlugins, true),
    actions: writeActions(context.appActions, true),
  };
  const all: HelperParts = {
    ...noExamples,
    examples: quoteExamples(examples, context.specs, context.ask),
  };
  return { all, noExamples, short };
}

// The whole project counts most here, so everything else that can go does, before any of the project.
function buildRequest(
  examples: readonly Example[],
  context: BuildContext,
  size: RequestSize,
): BuildRequest {
  const canRewrite = !HIDDEN_BLOCK.test(context.code) && !shownProject(context).isOutline;
  const promptOf = (sent: HelperParts, showing: Showing): Prompt => ({
    system: systemPrompt(sent, showing, context),
    messages: projectChat(context, sent),
  });
  const { all, noExamples, short } = builderParts(examples, context);
  const usedGuide = { ...short, guide: guideForUsedPlugins(context.guide, context.usedBlocks) };
  const full = { isWhole: canRewrite, hasStyle: true };
  const plain = { isWhole: canRewrite, hasStyle: false };
  const whole = [
    promptOf(noExamples, full),
    promptOf(short, full),
    promptOf(usedGuide, full),
    promptOf(usedGuide, plain),
    promptOf({ ...usedGuide, chat: context.chat.slice(-1) }, plain),
    promptOf({ ...usedGuide, guide: '', chat: context.chat.slice(-1) }, plain),
  ];
  const cut = smallerParts(short, context)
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
function answerProblem(
  text: string,
  { code }: BuildPlan,
  body: JsonValue | undefined,
): string | undefined {
  if (code !== undefined) {
    const problem = codeProblem(code, topMethodsOf(readPlugins(body)));
    if (problem !== undefined) return problem;
  } else if ([...text.matchAll(LOOSE_CODE)].some((found) => found[1]?.includes('mouse.'))) {
    return LOOSE_LINES;
  }
  // Without its last line the model may say it did something that nobody did.
  return text.search(DO) === -1 ? NO_DO_LINE : undefined;
}

/** `POST /ai/build`: the Builder's chat. The body and reply fields are listed in server/ai/README.md. */
export function makeBuildTool(examples: readonly Example[]): AiTool {
  const makeRequest = (body: JsonValue | undefined, size: RequestSize) => {
    const context = readBuildContext(body);
    return context === undefined ? undefined : buildRequest(examples, context, size);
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
      const problem = answerProblem(text, plan, body);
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
