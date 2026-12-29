import { fieldOf } from '../json.ts';
import type { JsonValue } from '../json.ts';
import { asData, oneLine, shortName } from './prompt-text.ts';

/** One thing the app can do when told, like opening a tool: its name, its words in the app's language, and
 * one line on what it is for, or ''. */
export type AppAction = { name: string; words: string; about: string };

// Room for every tool, file type and button of the app.
const MOST_ACTIONS = 120;
const MOST_ABOUT_CHARS = 200;
const ACTION_NAME = /^[A-Za-z0-9.-]{1,60}$/;

function readAppAction(value: unknown): AppAction | undefined {
  const name = fieldOf(value, 'name');
  const words = fieldOf(value, 'words');
  if (typeof name !== 'string' || typeof words !== 'string') return undefined;
  if (!ACTION_NAME.test(name)) return undefined;
  const sentAbout = fieldOf(value, 'about');
  const about = typeof sentAbout === 'string' ? oneLine(sentAbout, MOST_ABOUT_CHARS) : '';
  return { name, words: shortName(words), about };
}

/** The body's `appActions`, or undefined when they are missing, wrong or too many. */
export function readAppActions(body: JsonValue | undefined): AppAction[] | undefined {
  const list = fieldOf(body, 'appActions');
  if (!Array.isArray(list) || list.length > MOST_ACTIONS) return undefined;
  const actions = list.map(readAppAction);
  return actions.every((action) => action !== undefined) ? actions : undefined;
}

/** The actions the Builder may name, one a line; `hasAbout` adds what each is for. */
export function writeActions(actions: readonly AppAction[], hasAbout: boolean): string {
  const lines = actions.map(({ name, words, about }) =>
    hasAbout && about !== '' ? `${name}: ${words}. ${about}` : `${name}: ${words}`,
  );
  return asData(lines.join('\n'));
}

/** The app's tools and what each is for, one a line, for a mode that can't open them. */
export function writeTools(actions: readonly AppAction[]): string {
  const tools = actions.filter(({ about }) => about !== '');
  return asData(tools.map(({ words, about }) => `${words}: ${about}`).join('\n'));
}
