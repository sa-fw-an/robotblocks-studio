/** Puts values into words like `Note {number}`, by mark name. A mark with no value stays as it is (09 §9.4). */
export function fillWords(words: string, values: Record<string, string | number>): string {
  return words.replace(/\{(\w+)\}/g, (mark, name: string) => String(values[name] ?? mark));
}
