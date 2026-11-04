// The keys that change a picked note in Separate parts (`note-edits.ts`): Up and Down, Shift with
// Left or Right, T for a tie, a digit for a tuplet, and Insert.
const EDIT_KEYS = [
  'ArrowUp',
  'ArrowDown',
  'Shift+ArrowLeft',
  'Shift+ArrowRight',
  't',
  'Insert',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
];

/** Condensed is a view only, so a key that would change a picked note gives the words that say where to edit; any other key gives undefined. */
export function condensedKeyWords(refusal: string, key: string): string | undefined {
  return EDIT_KEYS.includes(key) ? refusal : undefined;
}
