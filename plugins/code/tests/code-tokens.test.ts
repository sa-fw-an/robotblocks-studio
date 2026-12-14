import { expect, test } from 'vitest';
import { readTokens } from '../code-tokens';

test('joining the tokens gives back the text', () => {
  const text = "await mouse.print('hi');\n// done";

  expect(
    readTokens(text)
      .map((token) => token.text)
      .join(''),
  ).toBe(text);
});

test('each token knows its line and kind', () => {
  const tokens = readTokens("x(-4.5,\n'a\\'b') // c").filter((token) => token.kind !== 'space');

  expect(tokens.map((token) => [token.kind, token.text, token.line])).toEqual([
    ['name', 'x', 1],
    ['sign', '(', 1],
    ['number', '-4.5', 1],
    ['sign', ',', 1],
    ['string', "'a\\'b'", 2],
    ['sign', ')', 2],
    ['comment', '// c', 2],
  ]);
});

test('a character the code view does not read is one unknown token', () => {
  expect(readTokens('#').map((token) => token.kind)).toEqual(['unknown']);
});
