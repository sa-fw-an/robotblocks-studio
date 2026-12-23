import { fieldOf } from '../json.ts';
import type { JsonValue } from '../json.ts';
import { shortName } from './prompt-text.ts';

/** One thing the app can do when told, like opening a tool: its name, and its words in the learner's language. */
export type AppAction = { name: string; words: string };

// About 50 today: every tool, file type and button. It has room to grow.
const MOST_ACTIONS = 120;
const ACTION_NAME = /^[A-Za-z0-9.-]{1,60}$/;

function readAppAction(value: unknown): AppAction | undefined {
  const name = fieldOf(value, 'name');
  const words = fieldOf(value, 'words');
  if (typeof name !== 'string' || typeof words !== 'string') return undefined;
  return ACTION_NAME.test(name) ? { name, words: shortName(words) } : undefined;
}

/** The body's `appActions`, or undefined when they are missing, wrong or too many. */
export function readAppActions(body: JsonValue | undefined): AppAction[] | undefined {
  const list = fieldOf(body, 'appActions');
  if (!Array.isArray(list) || list.length > MOST_ACTIONS) return undefined;
  const actions = list.map(readAppAction);
  return actions.every((action) => action !== undefined) ? actions : undefined;
}

/** The actions as the model reads them, one a line. */
export function listForPrompt(actions: readonly AppAction[]): string {
  if (actions.length === 0) return '';
  const lines = actions.map(({ name, words }) => `${name}: ${words}`);
  return `THE APP'S ACTIONS, each as its name and what it does:\n${lines.join('\n')}`;
}
