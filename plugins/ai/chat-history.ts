/** One message of a chat as the server reads it: who said it, and the words. */
export type SentMessage = { role: string; text: string };

/** Why the AI gave no answer: words ready to show, and whether asking the same again could help. */
export type AskFailure = { words: string; canTryAgain: boolean };

/** What asking the AI gives: its message, or why there is none. With `hasDoneSteps` the app has already
 * changed something for it, so the chat shows it even when the learner pressed Stop. */
export type ChatReply<Message> = { message: Message; hasDoneSteps?: boolean } | AskFailure;

/** How much of a chat goes to the server: the newest messages, at most this many, with at most this many characters in all. */
export type ChatCap = { mostMessages: number; mostCharacters: number };

/** The newest messages of a chat that fit the cap, starting with one by `firstRole`, so older turns
 * drop off a long chat and the server gets a short one. The newest message is always kept. */
export function newestMessages<Message extends SentMessage>(
  messages: readonly Message[],
  firstRole: string,
  cap: ChatCap,
): Message[] {
  let start = messages.length - 1;
  let characters = messages.at(-1)?.text.length ?? 0;
  while (start > 0 && messages.length - start < cap.mostMessages) {
    const older = messages[start - 1];
    if (older === undefined || characters + older.text.length > cap.mostCharacters) break;
    characters += older.text.length;
    start -= 1;
  }
  const kept = messages.slice(Math.max(start, 0));
  const firstKept = kept.findIndex((message) => message.role === firstRole);
  return firstKept === -1 ? [] : kept.slice(firstKept);
}

// The first half of a letter made of two units, like an emoji, which a cut can leave at the end.
const HALF_A_LETTER = /[\uD800-\uDBFF]$/;

/** The start of a text, for one longer than the server takes. */
export function cutText(text: string, mostCharacters: number): string {
  return text.slice(0, mostCharacters).replace(HALF_A_LETTER, '');
}
