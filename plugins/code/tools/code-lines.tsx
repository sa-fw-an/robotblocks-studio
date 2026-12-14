import { useMemo, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { readTokens } from '../code-tokens';
import type { Token } from '../code-tokens';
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

function ColoredText({ tokens }: { tokens: readonly Token[] }): ReactNode {
  return tokens.map((token, index) => (
    <span key={index} className={tokenClass(token.kind, token.text)}>
      {token.text}
    </span>
  ));
}

type LineRowProps = {
  line: CodeLine;
  tokens: readonly Token[];
  isActive: boolean;
  choose: () => void;
};

// Only the active line is in the tab order, so the whole code is one tab stop.
function LineRow({ line, tokens, isActive, choose }: LineRowProps): ReactNode {
  return (
    <div
      role="option"
      aria-selected={isActive}
      tabIndex={isActive ? 0 : -1}
      className={line.block === undefined ? 'code-line' : 'code-line code-shows-block'}
      onClick={choose}
    >
      <ColoredText tokens={tokens} />
    </div>
  );
}

// Where each key moves the focused line to, from `index` in `count` lines.
function movedIndex(key: string, index: number, count: number): number | undefined {
  if (key === 'ArrowDown') return Math.min(index + 1, count - 1);
  if (key === 'ArrowUp') return Math.max(index - 1, 0);
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  return undefined;
}

type LineKeys = {
  active: number;
  count: number;
  moveTo: (index: number) => void;
  show: (index: number) => void;
};

// Enter or Space shows the active line's block; the arrow keys, Home and End move the focus.
function pressLineKey(event: KeyboardEvent<HTMLDivElement>, keys: LineKeys): void {
  const isShow = event.key === 'Enter' || event.key === ' ';
  const moved = movedIndex(event.key, keys.active, keys.count);
  if (!isShow && moved === undefined) return;
  event.preventDefault();
  if (moved === undefined) {
    keys.show(keys.active);
    return;
  }
  keys.moveTo(moved);
  const line = event.currentTarget.children[moved];
  if (line instanceof HTMLElement) line.focus();
}

/** The code as one list: tab in once, walk it with arrow keys, and Enter or a click shows a line's block. */
export function CodeLines({ api, lines }: { api: PluginApi; lines: CodeLine[] }): ReactNode {
  const [chosen, setChosen] = useState(0);
  // The project may have lost lines since a line was chosen.
  const active = Math.min(chosen, lines.length - 1);
  // Splitting every line into tokens is work, so it is done again only when the lines change.
  const tokens = useMemo(() => lines.map((line) => readTokens(line.text)), [lines]);
  const showLine = (index: number) => {
    const block = lines[index]?.block;
    if (block !== undefined) api.tools.showBlock(block);
  };
  const pressKey = (event: KeyboardEvent<HTMLDivElement>) => {
    pressLineKey(event, { active, count: lines.length, moveTo: setChosen, show: showLine });
  };
  return (
    <div
      role="listbox"
      aria-label={api.text.find('codeLabel')}
      className="code-lines"
      dir="ltr"
      onKeyDown={pressKey}
    >
      {lines.map((line, index) => (
        <LineRow
          key={index}
          line={line}
          tokens={tokens[index] ?? []}
          isActive={index === active}
          choose={() => {
            setChosen(index);
            showLine(index);
          }}
        />
      ))}
    </div>
  );
}
