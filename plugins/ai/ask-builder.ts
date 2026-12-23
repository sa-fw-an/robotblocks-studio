import { isUntouchedProject } from '@rbs/plugin-api';
import type { AppAction, PlainObject, PluginApi } from '@rbs/plugin-api';
import { askAi, badAnswer } from './ask-ai';
import { chatBody, fixRequest } from './ask-assistant';
import type { AssistantMessage } from './ask-assistant';
import { carryOut, NEW_PROJECT } from './builder-steps';
import type { BuilderPlan, BuilderStep } from './builder-steps';
import type { ChatReply } from './chat-history';
import { tryProgram } from './try-program';
import type { ProgramProblem } from './try-program';

/** One message of Ask's Builder chat. The AI's holds what the app did for it, step by step. */
export type BuilderMessage = AssistantMessage & { steps?: BuilderStep[] };

// Each try is one of the learner's asks for the day, so it stops at the third.
const MOST_TRIES = 3;

/** The AI's answer: its words and what it wants done. */
type Answer = { text: string; plan: BuilderPlan };

// The app's actions the Builder may use. Ask is open already, so it never opens itself.
function usableActions(api: PluginApi): AppAction[] {
  return api.actions.list().filter(({ name }) => !name.endsWith('.ai.ask'));
}

function readPlan(api: PluginApi, answer: PlainObject, asked: readonly unknown[]): BuilderPlan {
  const { code, isAdded, title } = answer;
  const isClearing = asked.includes('clear');
  const isNewProject = asked.includes(NEW_PROJECT);
  const names = usableActions(api).map(({ name }) => name);
  return {
    ...(typeof code === 'string' ? { code } : {}),
    ...(typeof title === 'string' ? { title } : {}),
    way: isAdded === true && !isClearing && !isNewProject ? 'add' : 'replace',
    isUndoing: asked.includes('undo'),
    isStopping: asked.includes('stop'),
    isClearing,
    isNewProject,
    // A new program always plays, so the learner sees and hears it at once.
    isPlaying: typeof code === 'string' || asked.includes('play'),
    appActions: names.filter((name) => name !== NEW_PROJECT && asked.includes(name)),
  };
}

function readAnswer(api: PluginApi, answer: PlainObject): Answer | undefined {
  const { answer: words, actions } = answer;
  if (typeof words !== 'string' || !Array.isArray(actions)) return undefined;
  const text = words === '' ? api.text.find('builder.done') : words;
  return { text, plan: readPlan(api, answer, actions) };
}

/** An answer and what is still wrong with its program, if anything. */
type Tried = Answer & { problem?: ProgramProblem };

async function tryAnswer(api: PluginApi, answer: Answer): Promise<Tried> {
  const { code, way } = answer.plan;
  const problem = code === undefined ? undefined : await tryProgram(api, code, way);
  return { ...answer, problem };
}

/** What asking needs: the chat, how to stop, and what to call when the AI starts to fix its program. */
type Asking = {
  messages: readonly BuilderMessage[];
  stop: AbortSignal;
  onFixing: () => void;
};

// The Builder is told when the project holds only the app's first blocks, so it may write over them.
function builderBody(api: PluginApi, messages: readonly BuilderMessage[]) {
  const isUntouched = isUntouchedProject(api.program.read());
  return { ...chatBody(api, messages), appActions: usableActions(api), isUntouched };
}

// Asks, tries the program unseen, and sends a problem back, until it runs or the tries are used up.
async function askUntilItRuns(
  api: PluginApi,
  { messages, stop, onFixing }: Asking,
): Promise<ChatReply<BuilderMessage> | Tried> {
  let sent = [...messages];
  let last: Tried | undefined;
  for (let tries = 0; tries < MOST_TRIES; tries += 1) {
    const result = await askAi(api, '/ai/build', builderBody(api, sent), stop);
    // When a second ask fails, like a busy AI, the first program is still better than none.
    if ('words' in result) return last ?? result;
    const answer = readAnswer(api, result.answer);
    if (answer === undefined) return last ?? badAnswer(api);
    last = await tryAnswer(api, answer);
    if (last.problem === undefined || stop.aborted) return last;
    onFixing();
    const { text, plan } = last;
    sent = [...sent, { role: 'ai', text, code: plan.code }, fixRequest(last.problem.words)];
  }
  return last ?? badAnswer(api);
}

// The words for a program still wrong after every try: it stays out if the app can't read it.
function problemWords(api: PluginApi, { problem }: Tried): string | undefined {
  if (problem === undefined) return undefined;
  const key = problem.canPut ? 'builder.stillFails' : 'builder.cantRead';
  return api.text.find(key).replace('{problem}', () => problem.words);
}

/** Sends the chat to the Builder's route, then does what the AI says. A program is tried unseen first, and
 * goes back with its problem to be fixed. Blocks changed meanwhile, or another project, are left alone. */
export async function askBuilder(
  api: PluginApi,
  asking: Asking,
): Promise<ChatReply<BuilderMessage>> {
  const { id, blocks } = api.program.read();
  const tried = await askUntilItRuns(api, asking);
  if (!('plan' in tried)) return tried;
  const message: BuilderMessage = { role: 'ai', text: tried.text };
  if (asking.stop.aborted) return { message };
  const { plan } = tried;
  const { code } = plan;
  const shouldChangeBlocks = code !== undefined || plan.isClearing || plan.isUndoing;
  const now = api.program.read();
  if (now.id !== id || (shouldChangeBlocks && now.blocks !== blocks)) {
    return { message: { role: 'ai', text: api.text.find('builder.blocksChanged') } };
  }
  const problem = problemWords(api, tried);
  if (tried.problem?.canPut === false) {
    return { message: { role: 'ai', text: api.text.find('builder.gaveUp'), code, problem } };
  }
  const steps = await carryOut(api, plan, asking.stop);
  const isPut = code !== undefined;
  return { message: { ...message, code, isPut, problem, steps }, hasDoneSteps: steps.length > 0 };
}
