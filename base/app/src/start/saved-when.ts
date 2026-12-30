import { sayTimeAgo } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import { fillWords } from '../window/language-files';

const MILLISECONDS_PER_MINUTE = 60_000;

// The words for just now, and for longer ago with a `{when}` in them, by their text keys.
type WhenWords = { justNow: string; when: string };

function sayWhen(isoTime: string, words: WhenWords, findText: FindText, now: number): string {
  const time = Date.parse(isoTime);
  if (Number.isNaN(time)) return '';
  const minutes = Math.floor((now - time) / MILLISECONDS_PER_MINUTE);
  if (minutes < 1) return findText(words.justNow);
  const when = sayTimeAgo(minutes, (key) => findText(`window.start.ago.${key}`));
  return fillWords(findText(words.when), { when });
}

/** "Saved 3 minutes ago" or "Saved yesterday", in the window's language, for an ISO time. '' when the time can't be read. */
export function sayWhenSaved(isoTime: string, findText: FindText, now = Date.now()): string {
  const words = { justNow: 'window.start.savedJustNow', when: 'window.start.savedWhen' };
  return sayWhen(isoTime, words, findText, now);
}

/** "deleted yesterday", as `sayWhenSaved` does. */
export function sayWhenDeleted(isoTime: string, findText: FindText, now = Date.now()): string {
  const words = { justNow: 'editor.deletedJustNow', when: 'editor.deletedWhen' };
  return sayWhen(isoTime, words, findText, now);
}
