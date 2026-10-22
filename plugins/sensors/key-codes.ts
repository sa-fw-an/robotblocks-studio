// v3's keyboard block gives the browser's old key codes, and v3 projects compare with them, like 37 for ←.
const NAMED_KEY_CODES: Record<string, number> = {
  Backspace: 8,
  Tab: 9,
  Enter: 13,
  Shift: 16,
  Control: 17,
  Alt: 18,
  Escape: 27,
  ' ': 32,
  ArrowLeft: 37,
  ArrowUp: 38,
  ArrowRight: 39,
  ArrowDown: 40,
  Delete: 46,
};

/** The old key code v3 gives for a key, like 65 for `a` and 37 for `ArrowLeft`; 0 for a key it has none for. */
export function keyCodeOf(key: string): number {
  const named = NAMED_KEY_CODES[key];
  if (named !== undefined) return named;
  // Letters give the code of the capital letter, digits their own character code.
  if (/^[a-z0-9]$/i.test(key)) return key.toUpperCase().charCodeAt(0);
  return 0;
}
