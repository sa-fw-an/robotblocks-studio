/** Puts values into a text's `{name}` gaps, so each language can put the words in its own order (09 §9.4). */
export function fillWords(text: string, values: Record<string, string | number>): string {
  let filled = text;
  for (const [name, value] of Object.entries(values)) {
    filled = filled.replaceAll(`{${name}}`, String(value));
  }
  return filled;
}
