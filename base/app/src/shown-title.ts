import type { FindText } from './find-text';

/** A project's title as the user sees it: a project with no title shows, and is found by, the word for untitled. */
export function shownTitle(title: string, findText: FindText): string {
  return title === '' ? findText('window.untitled') : title;
}
