import { fieldOf } from '../json.ts';
import type { JsonValue } from '../json.ts';
import type { ModelMessage } from './model-types.ts';
import { cutText } from './prompt-text.ts';

// Enough of a wish to know its language and what it asks for.
const MOST_QUOTED_CHARS = 500;
// A language's tag, like ar, pt-BR or zh-Hant.
const LANGUAGE_TAG = /^[a-z]{2,3}(-([A-Z]{2}|[A-Za-z]{4}))?$/;
const languageNames = new Intl.DisplayNames('en', { type: 'language' });

/** What the learner asked last. The app writes a message too, marked `isFix`, when it can't use a program. */
export function newestAsk(body: JsonValue | undefined, chat: readonly ModelMessage[]): string {
  const messages = fieldOf(body, 'messages');
  const isFix = (index: number) =>
    Array.isArray(messages) && fieldOf(messages[index], 'isFix') === true;
  return chat.findLast(({ role }, index) => role === 'user' && !isFix(index))?.text ?? '';
}

/** The name of the app's language, like Arabic, or '' when the app sent none. */
export function readLanguage(body: JsonValue | undefined): string {
  const tag = fieldOf(body, 'language');
  if (typeof tag !== 'string' || !LANGUAGE_TAG.test(tag)) return '';
  return languageNames.of(tag) ?? '';
}

// Letters that English and its neighbours are not written in.
const OTHER_LETTERS = /[^\p{Script=Latin}\P{L}]/u;
// With fewer words, like "disco", the language of a wish can't be told.
const SENTENCE_WORDS = 4;

// Told only "the language of my wish", a model falls back to the English of its rules.
function languageOf(ask: string, language: string): string {
  if (OTHER_LETTERS.test(ask)) return 'the language of my wish, never in English';
  if (language === '') return 'the language of my wish';
  if (ask.trim().split(/\s+/).length < SENTENCE_WORDS) return language;
  return `the language of my wish. It is in Latin letters, so look at its words to tell if that is English, ${language} or another`;
}

/** The chat with a last word on the language to answer in, where a model reads it best. After the app's own
 * English message it also says the wish again, so the answer is about that. */
export function withReminder(
  chat: readonly ModelMessage[],
  ask: string,
  language: string,
): ModelMessage[] {
  const newest = chat.at(-1);
  if (newest === undefined) return [];
  const isAsk = newest.text === ask;
  const wish = isAsk ? '' : `My wish is still: "${cutText(ask, MOST_QUOTED_CHARS)}"\n`;
  const reminder = `(Write all your words, action names and lyrics in ${languageOf(ask, language)}.)`;
  return [...chat.slice(0, -1), { ...newest, text: `${newest.text}\n\n${wish}${reminder}` }];
}
