import { fieldOf } from '../json.ts';
import type { ModelMessage } from './model-types.ts';
import { cutText } from './prompt-text.ts';

/** How long a chat may be: how many messages, and how long a learner's one may be, and where the AI's is cut. */
export type ChatLimits = { mostMessages: number; mostLearnerChars: number; mostAiChars: number };

// The app's names for the two sides of a chat, and the model's own names for them.
const MODEL_ROLES: Readonly<Record<string, 'user' | 'assistant'>> = {
  learner: 'user',
  ai: 'assistant',
};

function readMessage(message: unknown, limits: ChatLimits): ModelMessage | undefined {
  const role = fieldOf(message, 'role');
  const text = fieldOf(message, 'text');
  if (typeof role !== 'string' || typeof text !== 'string') return undefined;
  const modelRole = Object.hasOwn(MODEL_ROLES, role) ? MODEL_ROLES[role] : undefined;
  if (modelRole === undefined) return undefined;
  // A blank message is refused: some providers, like Anthropic, refuse one too.
  if (text.trim() === '') return undefined;
  if (modelRole === 'assistant')
    return { role: modelRole, text: cutText(text, limits.mostAiChars) };
  return text.length > limits.mostLearnerChars ? undefined : { role: modelRole, text };
}

/** The chat the app sent as `messages`, each `{ role: 'learner' | 'ai', text }`, as the model's
 * messages; or undefined when it is empty, too long, or doesn't end with the learner's message. */
export function readChat(body: unknown, limits: ChatLimits): ModelMessage[] | undefined {
  const messages = fieldOf(body, 'messages');
  if (!Array.isArray(messages) || messages.length === 0) return undefined;
  if (messages.length > limits.mostMessages) return undefined;
  const chat: ModelMessage[] = [];
  for (const message of messages) {
    const read = readMessage(message, limits);
    if (read === undefined) return undefined;
    chat.push(read);
  }
  return chat.at(-1)?.role === 'user' ? chat : undefined;
}

/** The newest turns that fit in `mostChars` together, starting with a learner's. The newest one always stays. */
export function newestTurns(chat: readonly ModelMessage[], mostChars: number): ModelMessage[] {
  const kept: ModelMessage[] = [];
  let chars = 0;
  for (const message of chat.toReversed()) {
    chars += message.text.length;
    if (kept.length > 0 && chars > mostChars) break;
    kept.unshift(message);
  }
  // Some providers, like Anthropic, refuse a chat that starts with the model's own turn.
  while (kept[0]?.role === 'assistant') kept.shift();
  return kept;
}
