import type { PlainValue } from '@rbs/plugin-api';

/** Puts values into words from a text file: `There's no variable called '{name}'.` with `{ name: 'x' }`. */
export function fillWords(words: string, values: Record<string, PlainValue | undefined>): string {
  return words.replace(/\{(\w+)\}/g, (whole, name: string) => {
    const value = values[name];
    if (value === undefined) return whole;
    return typeof value === 'object' ? JSON.stringify(value) : String(value);
  });
}
