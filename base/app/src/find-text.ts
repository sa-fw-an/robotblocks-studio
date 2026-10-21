import type { PlainObject, PlainValue } from '@rbs/plugin-api';

/** Finds the words for a text key, like `logic.repeat.label` (09 §9.1). */
export type FindText = (key: string) => string;

/** One language's words, by topic: each plugin's text/<language>.json under the plugin's name (09 §9.1). */
export type LanguageFiles = Record<string, PlainObject>;

function isPlainObject(value: PlainValue | undefined): value is PlainObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// The key's first part picks the file; the other parts walk into it.
function findIn(files: LanguageFiles, key: string): string | undefined {
  const [topic = '', ...path] = key.split('.');
  let found: PlainValue | undefined = files[topic];
  for (const part of path) {
    if (!isPlainObject(found)) return undefined;
    found = found[part];
  }
  return typeof found === 'string' ? found : undefined;
}

/** Looks in the chosen language, then English, then gives back the key itself, so nothing is ever blank (09 §9.2). */
export function makeFindText(chosen: LanguageFiles, english: LanguageFiles): FindText {
  return (key) => findIn(chosen, key) ?? findIn(english, key) ?? key;
}
