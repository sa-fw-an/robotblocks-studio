import type { PlainObject } from '@rbs/plugin-api';
import { makeFindText } from '../find-text';
import type { LanguageFiles } from '../find-text';
import languageNames from '../../text/languages.json' with { type: 'json' };
import { BASE_ENGLISH, makeLanguageFiles } from './language-files';
import { PSEUDO_LANGUAGE_CODES, makePseudoLanguage } from './pseudo-languages';

// Each language's words are a file of their own, fetched the first time the language is used (10 §3.2).
const WORD_LOADERS: Readonly<Record<string, () => Promise<{ default: LanguageFiles }>>> = {
  es: () => import('../../text/es.json', { with: { type: 'json' } }),
  ar: () => import('../../text/ar.json', { with: { type: 'json' } }),
  az: () => import('../../text/az.json', { with: { type: 'json' } }),
  bn: () => import('../../text/bn.json', { with: { type: 'json' } }),
  de: () => import('../../text/de.json', { with: { type: 'json' } }),
  fr: () => import('../../text/fr.json', { with: { type: 'json' } }),
  gug: () => import('../../text/gug.json', { with: { type: 'json' } }),
  he: () => import('../../text/he.json', { with: { type: 'json' } }),
  hi: () => import('../../text/hi.json', { with: { type: 'json' } }),
  ig: () => import('../../text/ig.json', { with: { type: 'json' } }),
  it: () => import('../../text/it.json', { with: { type: 'json' } }),
  ja: () => import('../../text/ja.json', { with: { type: 'json' } }),
  ko: () => import('../../text/ko.json', { with: { type: 'json' } }),
  mr: () => import('../../text/mr.json', { with: { type: 'json' } }),
  'pt-BR': () => import('../../text/pt-BR.json', { with: { type: 'json' } }),
  quz: () => import('../../text/quz.json', { with: { type: 'json' } }),
  ta: () => import('../../text/ta.json', { with: { type: 'json' } }),
  te: () => import('../../text/te.json', { with: { type: 'json' } }),
  th: () => import('../../text/th.json', { with: { type: 'json' } }),
  tr: () => import('../../text/tr.json', { with: { type: 'json' } }),
  ur: () => import('../../text/ur.json', { with: { type: 'json' } }),
  'zh-CN': () => import('../../text/zh-CN.json', { with: { type: 'json' } }),
  'zh-TW': () => import('../../text/zh-TW.json', { with: { type: 'json' } }),
};

/** The base's own words for one language. English is in the code; another language's file is fetched (09 §9.1). */
export async function loadBaseWords(language: string): Promise<LanguageFiles> {
  const load = WORD_LOADERS[language];
  return load === undefined ? BASE_ENGLISH : (await load()).default;
}

/** Each offered language's code, with its name in that language. The test languages join only when asked for (12 §8). */
export function listLanguageNames(withPseudo: boolean): Record<string, string> {
  const names: Record<string, string> = { ...languageNames };
  if (!withPseudo) return names;
  for (const code of PSEUDO_LANGUAGE_CODES) {
    const files = makePseudoLanguage(code, BASE_ENGLISH);
    names[code] = makeFindText(files, BASE_ENGLISH)('window.languageName');
  }
  return names;
}

/** One language's words: the base's file joined with each plugin's file, or a test language made from English (09 §9.1). */
export function chooseLanguageFiles(
  language: string,
  english: LanguageFiles,
  baseWords: LanguageFiles,
  pluginWords: Readonly<Record<string, PlainObject>>,
): LanguageFiles {
  if (PSEUDO_LANGUAGE_CODES.includes(language)) return makePseudoLanguage(language, english);
  return makeLanguageFiles(baseWords, pluginWords);
}
