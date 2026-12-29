import { askAssistant } from '../../../plugins/ai/ask-assistant';
import { askBuilder } from '../../../plugins/ai/ask-builder';
import type { BuilderMessage } from '../../../plugins/ai/ask-builder';
import type { ChatReply } from '../../../plugins/ai/chat-history';
import type { CodeService } from '../../../plugins/code/services';
import { readFileSync } from 'node:fs';
import type { Ask, Outcome } from './ask-types';
import { firstProjectText, openStudio, workedOnText } from './open-studio';
import type { Studio } from './open-studio';

// How long the open project plays before the ask, so the AI hears of a block that fails, and how often its clock ticks.
const PLAY_FIRST_SECONDS = 8;
const TICK_SECONDS = 0.025;

/** One ask's outcome and the steps the app told of, or nothing with the app's words for why there is no answer. */
export type Answer = { outcome: Outcome; steps: string[] } | { noAnswer: string };

function codeOf({ base }: Studio): CodeService {
  return base.kernel.apiFor('ai').services.get<CodeService>('code');
}

function projectFromCode(studio: Studio, code: string): string {
  const project = codeOf(studio).tryOut(code, 'replace');
  if (project === undefined) {
    throw new Error(`The app can't read it: ${codeOf(studio).findProblem(code) ?? ''}`);
  }
  return workedOnText(project);
}

/** Opens the project an ask is about, as someone who worked on it would have it. */
export function openAskProject(studio: Studio, { open, changedTo }: Ask): void {
  const { program } = studio.base;
  if (open === undefined) program.open(firstProjectText());
  else if ('code' in open) program.open(projectFromCode(studio, open.code));
  else {
    const file = new URL(`../examples/${open.example}`, import.meta.url);
    program.open(readFileSync(file, 'utf8'));
  }
  if (changedTo === undefined) return;
  const problem = codeOf(studio).put(changedTo, 'replace');
  if (problem !== undefined) throw new Error(problem);
}

// Someone who asks about their project has pressed Play before.
async function playFirst({ base }: Studio): Promise<void> {
  await base.engine.play(1);
  for (let time = 0; time < PLAY_FIRST_SECONDS; time += TICK_SECONDS) {
    base.clock.advance(TICK_SECONDS);
  }
  base.engine.stop();
  await Promise.resolve();
}

function askIn({ base }: Studio, { mode, words }: Ask): Promise<ChatReply<BuilderMessage>> {
  const api = base.kernel.apiFor('ai');
  const messages = [{ role: 'learner' as const, text: words }];
  const stop = new AbortController().signal;
  return mode === 'helper'
    ? askAssistant(api, messages, stop)
    : askBuilder(api, { messages, stop, onFixing: () => undefined });
}

/** Asks one thing in a freshly started app, as Ask does, and gives what came of it. */
export async function askInStudio(ask: Ask): Promise<Answer> {
  const studio = await openStudio();
  const { program } = studio.base;
  openAskProject(studio, ask);
  if (ask.open !== undefined) await playFirst(studio);
  const before = program.read();
  const reply = await askIn(studio, ask);
  if ('words' in reply) return { noAnswer: reply.words };
  const { text, code, problem, steps = [] } = reply.message;
  // The Builder has put its program in; the Helper's goes in at a press of its button.
  const isWaiting = ask.mode === 'helper' && code !== undefined && problem === undefined;
  if (isWaiting) codeOf(studio).put(code, 'replace');
  const after = program.read();
  return {
    steps: steps.map(({ words }) => words),
    outcome: { words: text, actions: studio.actionsRun, before, after, code, problem },
  };
}
