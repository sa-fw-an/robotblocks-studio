import { askAssistant } from '../../../plugins/ai/ask-assistant';
import { askBuilder } from '../../../plugins/ai/ask-builder';
import type { BuilderMessage } from '../../../plugins/ai/ask-builder';
import type { ChatReply } from '../../../plugins/ai/chat-history';
import type { CodeService } from '../../../plugins/code/services';
import { readExampleFile } from '../tests/example-base';
import type { Ask, Outcome } from './ask-types';
import { firstProjectText, openStudio, workedOnText } from './open-studio';
import type { Studio } from './open-studio';

// How long the open project plays before the ask, so the AI hears of a block that fails, and how often its clock ticks.
const PLAY_FIRST_SECONDS = 8;
const TICK_SECONDS = 0.025;

/** One ask's outcome, or the app's words for why there is no answer. */
export type Answer = { outcome: Outcome } | { noAnswer: string };

function putCode({ base }: Studio, code: string): void {
  const problem = base.kernel.apiFor('ai').services.get<CodeService>('code').put(code, 'replace');
  if (problem !== undefined) throw new Error(problem);
}

/** Opens the project an ask is about, as someone who worked on it would have it. */
export function openAskProject(studio: Studio, { open, example, changedTo }: Ask): void {
  const { program } = studio.base;
  program.open(example === undefined ? firstProjectText() : readExampleFile(example));
  if (open !== undefined) {
    putCode(studio, open);
    // Opened afresh, so there is nothing to undo.
    program.open(workedOnText(program.read()));
  }
  if (changedTo !== undefined) putCode(studio, changedTo);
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
  if (ask.open !== undefined || ask.example !== undefined) await playFirst(studio);
  const before = program.read();
  const reply = await askIn(studio, ask);
  if ('words' in reply) return { noAnswer: reply.words };
  const { text, code, problem } = reply.message;
  // The Builder has put its program in; the Helper's goes in at a press of its button.
  const isWaiting = ask.mode === 'helper' && code !== undefined && problem === undefined;
  if (isWaiting) putCode(studio, code);
  const after = program.read();
  return { outcome: { words: text, actions: studio.actionsRun, before, after, code, problem } };
}
