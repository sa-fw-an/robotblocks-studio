import type { PlainObject } from '@rbs/plugin-api';
import { makeFindText } from '../find-text';
import type { LanguageFiles } from '../find-text';
import arabic from '../../text/ar.json' with { type: 'json' };
import azerbaijani from '../../text/az.json' with { type: 'json' };
import bengali from '../../text/bn.json' with { type: 'json' };
import german from '../../text/de.json' with { type: 'json' };
import spanish from '../../text/es.json' with { type: 'json' };
import french from '../../text/fr.json' with { type: 'json' };
import guarani from '../../text/gug.json' with { type: 'json' };
import hebrew from '../../text/he.json' with { type: 'json' };
import hindi from '../../text/hi.json' with { type: 'json' };
import igbo from '../../text/ig.json' with { type: 'json' };
import italian from '../../text/it.json' with { type: 'json' };
import japanese from '../../text/ja.json' with { type: 'json' };
import korean from '../../text/ko.json' with { type: 'json' };
import marathi from '../../text/mr.json' with { type: 'json' };
import portuguese from '../../text/pt-BR.json' with { type: 'json' };
import quechua from '../../text/quz.json' with { type: 'json' };
import tamil from '../../text/ta.json' with { type: 'json' };
import telugu from '../../text/te.json' with { type: 'json' };
import thai from '../../text/th.json' with { type: 'json' };
import turkish from '../../text/tr.json' with { type: 'json' };
import urdu from '../../text/ur.json' with { type: 'json' };
import simplifiedChinese from '../../text/zh-CN.json' with { type: 'json' };
import traditionalChinese from '../../text/zh-TW.json' with { type: 'json' };
import { BASE_ENGLISH, makeLanguageFiles } from './language-files';
import { PSEUDO_LANGUAGE_CODES, makePseudoLanguage } from './pseudo-languages';

/** The base's own words for each language, by code. A language is offered when the base has its file (09 §9.1). */
export const BASE_LANGUAGES: Readonly<Record<string, LanguageFiles>> = {
  en: BASE_ENGLISH,
  es: spanish,
  ar: arabic,
  az: azerbaijani,
  bn: bengali,
  de: german,
  fr: french,
  gug: guarani,
  he: hebrew,
  hi: hindi,
  ig: igbo,
  it: italian,
  ja: japanese,
  ko: korean,
  mr: marathi,
  'pt-BR': portuguese,
  quz: quechua,
  ta: tamil,
  te: telugu,
  th: thai,
  tr: turkish,
  ur: urdu,
  'zh-CN': simplifiedChinese,
  'zh-TW': traditionalChinese,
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
