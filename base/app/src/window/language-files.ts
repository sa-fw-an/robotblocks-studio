import type { PlainObject, PlainValue } from '@rbs/plugin-api';
import type { LanguageFiles } from '../find-text';
import english from '../../text/en.json' with { type: 'json' };

/** The base's own English words, by topic, like `window` (09 §9.1). */
export const BASE_ENGLISH: LanguageFiles = english;

/** Joins the base's words for one language with each plugin's `text/` file for it, by plugin name (09 §9.1). */
export function makeLanguageFiles(
  baseWords: LanguageFiles,
  pluginWords: Readonly<Record<string, PlainObject>>,
): LanguageFiles {
  for (const plugin of Object.keys(pluginWords)) {
    if (plugin in baseWords) throw new Error(`The plugin ${plugin} has a base text topic's name`);
  }
  return { ...baseWords, ...pluginWords };
}

/** Puts values into words at their `{name}` marks, so a language can put them in any order (09 §9.4). */
export function fillWords(
  words: string,
  values: Readonly<Record<string, PlainValue | undefined>>,
): string {
  return words.replaceAll(/\{(\w+)\}/g, (mark, name: string) => {
    const value = values[name];
    if (value === undefined) return mark;
    return typeof value === 'object' ? JSON.stringify(value) : String(value);
  });
}
