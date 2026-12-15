import { fieldOf } from '../json.ts';
import type { ModelMessage } from './model-types.ts';

/** How long a chat may be: how many messages, and how long a learner's or the AI's one may be. */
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
  const mostChars = modelRole === 'user' ? limits.mostLearnerChars : limits.mostAiChars;
  // A blank message is refused: some providers, like Anthropic, refuse one too.
  if (text.trim() === '' || text.length > mostChars) return undefined;
  return { role: modelRole, text };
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
