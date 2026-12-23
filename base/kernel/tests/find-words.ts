import { isPlainObject } from '@rbs/plugin-api';
import type { PlainObject, PlainValue } from '@rbs/plugin-api';

/** Finds words by their full text key, like `logic.repeat.label`, in words kept by plugin name. A key with no words gives itself back, as in the running app. */
export function makeFindWords(words: PlainObject): (fullKey: string) => string {
  return (fullKey) => {
    let found: PlainValue = words;
    for (const part of fullKey.split('.')) {
      if (!isPlainObject(found)) return fullKey;
      found = found[part] ?? fullKey;
    }
    return typeof found === 'string' ? found : fullKey;
  };
}
