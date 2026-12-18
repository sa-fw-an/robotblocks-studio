/** One message as the saved chat writes it: who said it, a title if it has one, its words, and what the AI made. */
export type SavedMessage = { role: string; text: string; title?: string; made?: string };

/** A chat as plain text to save: each message under the name of who said it, a blank line between them. */
export function chatAsText(
  messages: readonly SavedMessage[],
  speakers: Readonly<Record<string, string>>,
): string {
  return messages
    .map((message) => {
      const lines = [`${speakers[message.role] ?? message.role}:`];
      if (message.title !== undefined) lines.push(message.title);
      lines.push(message.text);
      if (message.made !== undefined) lines.push('', message.made);
      return lines.join('\n');
    })
    .join('\n\n')
    .concat('\n');
}
