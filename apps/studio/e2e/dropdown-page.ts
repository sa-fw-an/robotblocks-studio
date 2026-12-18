import type { Locator } from '@playwright/test';
import BASE_ENGLISH from '../../../base/app/text/en.json' with { type: 'json' };
import LANGUAGE_NAMES from '../../../base/app/text/languages.json' with { type: 'json' };

function escapeForPattern(words: string): string {
  return words.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** A dropdown, by its label: its button is named by the label, then the choice it shows. */
export function dropdown(scope: Locator, label: string): Locator {
  return scope.getByRole('button', { name: new RegExp(`^${escapeForPattern(label)} `) });
}

/** Picks `words` from the dropdown with `label`, as a user would: opens its list, then clicks the choice. */
export async function chooseFromDropdown(
  scope: Locator,
  label: string,
  words: string,
): Promise<void> {
  await dropdown(scope, label).click();
  const list = scope.page().getByRole('listbox', { name: label });
  await list.getByRole('option', { name: words, exact: true }).click();
}

/** A language's name, as the Language dropdown shows it. The test languages are named in English. */
export function languageName(code: string): string {
  if (code === 'en-x-reversed') return BASE_ENGLISH.window.pseudoReversedName;
  if (code === 'en-x-rtl') return BASE_ENGLISH.window.pseudoRightToLeftName;
  return Object.entries(LANGUAGE_NAMES).find(([known]) => known === code)?.[1] ?? code;
}
