import type { PlainObject } from '@rbs/plugin-api';
import { makeFindText } from '../find-text';
import type { LanguageFiles } from '../find-text';
import arabic from '../../text/ar.json' with { type: 'json' };
import spanish from '../../text/es.json' with { type: 'json' };
import { BASE_ENGLISH, makeLanguageFiles } from './language-files';
import { PSEUDO_LANGUAGE_CODES, makePseudoLanguage } from './pseudo-languages';

/** The base's own words for each language, by code. A language is offered when the base has its file (09 §9.1). */
export const BASE_LANGUAGES: Readonly<Record<string, LanguageFiles>> = {
  en: BASE_ENGLISH,
  es: spanish,
  ar: arabic,
};

function languageName(files: LanguageFiles): string {
  return makeFindText(files, BASE_ENGLISH)('window.languageName');
}

/** Each offered language's code, with its name in that language. The test languages join only when asked for (12 §8). */
export function listLanguageNames(withPseudo: boolean): Record<string, string> {
  const names: Record<string, string> = {};
  for (const [code, files] of Object.entries(BASE_LANGUAGES)) names[code] = languageName(files);
  if (!withPseudo) return names;
  for (const code of PSEUDO_LANGUAGE_CODES) {
    names[code] = languageName(makePseudoLanguage(code, BASE_ENGLISH));
  }
  return names;
}

/** One language's words: the base's file joined with each plugin's file, or a test language made from English (09 §9.1). */
export function chooseLanguageFiles(
  language: string,
  english: LanguageFiles,
  pluginWords: Readonly<Record<string, PlainObject>>,
): LanguageFiles {
  if (PSEUDO_LANGUAGE_CODES.includes(language)) return makePseudoLanguage(language, english);
  return makeLanguageFiles(BASE_LANGUAGES[language] ?? BASE_ENGLISH, pluginWords);
}
