import type { ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { readTokens } from '../code-tokens';
import type { CodeLine } from '../write-code';

const KEYWORDS = new Set([
  'async',
  'await',
  'function',
  'for',
  'let',
  'if',
  'else',
  'while',
  'true',
  'false',
  'null',
]);

function tokenClass(kind: string, text: string): string {
  if (kind === 'name' && KEYWORDS.has(text)) return 'code-keyword';
  return `code-${kind}`;
}

function ColoredText({ text }: { text: string }): ReactNode {
  return readTokens(text).map((token, index) => (
    <span key={index} className={tokenClass(token.kind, token.text)}>
      {token.text}
    </span>
  ));
}

/** The code, one row per line. A line written from a block is a button that shows that block in the editor. */
export function CodeLines({ api, lines }: { api: PluginApi; lines: CodeLine[] }): ReactNode {
  return (
    <pre className="code-lines" dir="ltr">
      {lines.map((line, index) => {
        const block = line.block;
        if (block === undefined) {
          return (
            <span key={index} className="code-line">
              <ColoredText text={line.text} />
            </span>
          );
        }
        return (
          <button
            key={index}
            type="button"
            className="code-line"
            onClick={() => {
              api.tools.showBlock(block);
            }}
          >
            <ColoredText text={line.text} />
          </button>
        );
      })}
    </pre>
  );
}
