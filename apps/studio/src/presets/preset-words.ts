import type { PlainObject } from '@rbs/plugin-api';
import arabic from './text/ar.json' with { type: 'json' };
import english from './text/en.json' with { type: 'json' };
import spanish from './text/es.json' with { type: 'json' };

/** The preset cards' words for each language, by language code (09 §9.1). */
export const PRESET_WORDS: Readonly<Record<string, PlainObject>> = {
  en: english,
  es: spanish,
  ar: arabic,
};
