import type { PlainObject } from '@rbs/plugin-api';
import { makeFindText } from '../find-text';
import type { LanguageFiles } from '../find-text';
import languageNames from '../../text/languages.json' with { type: 'json' };
import { BASE_ENGLISH, makeLanguageFiles } from './language-files';
import { PSEUDO_LANGUAGE_CODES, makePseudoLanguage } from './pseudo-languages';

// Each language's words are a file of their own, fetched the first time the language is used.
// No `with { type: 'json' }` here: Vite's dev server sends JSON as JavaScript, which the browser then refuses.
const WORD_LOADERS: Readonly<Record<string, () => Promise<{ default: LanguageFiles }>>> = {
  es: () => import('../../text/es.json'),
  ar: () => import('../../text/ar.json'),
  ay: () => import('../../text/ay.json'),
  az: () => import('../../text/az.json'),
  bn: () => import('../../text/bn.json'),
  de: () => import('../../text/de.json'),
  'en-GB': () => import('../../text/en-GB.json'),
  fr: () => import('../../text/fr.json'),
  gug: () => import('../../text/gug.json'),
  he: () => import('../../text/he.json'),
  hi: () => import('../../text/hi.json'),
  ig: () => import('../../text/ig.json'),
  it: () => import('../../text/it.json'),
  ja: () => import('../../text/ja.json'),
  'ja-kana': () => import('../../text/ja-kana.json'),
  ko: () => import('../../text/ko.json'),
  mr: () => import('../../text/mr.json'),
  'pt-BR': () => import('../../text/pt-BR.json'),
  quz: () => import('../../text/quz.json'),
  ta: () => import('../../text/ta.json'),
  te: () => import('../../text/te.json'),
  th: () => import('../../text/th.json'),
  tr: () => import('../../text/tr.json'),
  ur: () => import('../../text/ur.json'),
  'zh-CN': () => import('../../text/zh-CN.json'),
  'zh-TW': () => import('../../text/zh-TW.json'),
};

/** The base's own words for one language. English is in the code; another language's file is fetched. */
export async function loadBaseWords(language: string): Promise<LanguageFiles> {
  const load = WORD_LOADERS[language];
  return load === undefined ? BASE_ENGLISH : (await load()).default;
}

/** Each offered language's code, with its name in that language. The test languages join only when asked for. */
export function listLanguageNames(withPseudo: boolean): Record<string, string> {
  const names: Record<string, string> = { ...languageNames };
  if (!withPseudo) return names;
  for (const code of PSEUDO_LANGUAGE_CODES) {
    const files = makePseudoLanguage(code, BASE_ENGLISH);
    names[code] = makeFindText(files, BASE_ENGLISH)('window.languageName');
  }
  return names;
}

/** One language's words: the base's file joined with each plugin's file, or a test language made from English. */
export function chooseLanguageFiles(
  language: string,
  english: LanguageFiles,
  baseWords: LanguageFiles,
  pluginWords: Readonly<Record<string, PlainObject>>,
): LanguageFiles {
  if (PSEUDO_LANGUAGE_CODES.includes(language)) return makePseudoLanguage(language, english);
  return makeLanguageFiles(baseWords, pluginWords);
}
