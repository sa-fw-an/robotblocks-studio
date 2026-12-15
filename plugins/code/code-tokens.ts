// What kind of word or sign a token is. `unknown` is the rest of the code from a character the code view doesn't read.
type TokenKind = 'space' | 'comment' | 'string' | 'number' | 'name' | 'sign' | 'unknown';

/** One piece of code text, and the line it starts on, counted from 1. */
export type Token = { kind: TokenKind; text: string; line: number };

// Tried in this order at each place. Sticky (`y`) patterns match only right where reading is.
const TOKEN_PATTERNS: readonly (readonly [TokenKind, RegExp])[] = [
  ['space', /\s+/y],
  ['comment', /\/\/[^\r\n]*/y],
  ['string', /'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"/y],
  // A minus is a sign of its own, so `a-1` is `a - 1`. The reader puts it back on `-1`.
  ['number', /\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/y],
  ['name', /[A-Za-z_$][\w$]*/y],
  ['sign', /===|!==|=>|\+\+|<=|>=|&&|\|\||[(){}[\],;:.<>=!+\-*/%]/y],
];

function matchAt(text: string, start: number): { kind: TokenKind; text: string } {
  for (const [kind, pattern] of TOKEN_PATTERNS) {
    pattern.lastIndex = start;
    const found = pattern.exec(text);
    if (found !== null) return { kind, text: found[0] };
  }
  // Reading stops at the first character it doesn't know: the rest is one unknown token.
  // Going on could try each later quote against the whole rest of its line, which is slow.
  return { kind: 'unknown', text: text.slice(start) };
}

/** Splits code text into tokens, spaces and comments included, so joining their text gives it back. */
export function readTokens(text: string): Token[] {
  const tokens: Token[] = [];
  let line = 1;
  for (let start = 0; start < text.length;) {
    const token = matchAt(text, start);
    tokens.push({ ...token, line });
    line += token.text.split('\n').length - 1;
    start += token.text.length;
  }
  return tokens;
}
