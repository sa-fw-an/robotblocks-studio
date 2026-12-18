import { useRef } from 'react';
import type { KeyboardEvent, PointerEvent, ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import { CONSOLE_HIGHEST_HEIGHT, CONSOLE_LOWEST_HEIGHT } from './use-code-console';
import type { CodeConsole, ConsoleEntry } from './use-code-console';

// Each arrow key press makes the console this much taller or shorter.
const KEY_STEP = 24;

type PanelProps = { api: PluginApi; output: CodeConsole };

// The divider above the console: drag it, or use the arrow keys, to make the console taller or shorter.
function Divider({ api, output }: PanelProps): ReactNode {
  const drag = useRef<{ startY: number; startHeight: number } | undefined>(undefined);
  const press = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { startY: event.clientY, startHeight: output.height };
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current === undefined) return;
    output.resize(drag.current.startHeight + drag.current.startY - event.clientY);
  };
  const pressKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const by = { ArrowUp: KEY_STEP, ArrowDown: -KEY_STEP }[event.key];
    if (by === undefined) return;
    event.preventDefault();
    output.resize(output.height + by);
  };
  return (
    <div
      role="separator"
      tabIndex={0}
      aria-orientation="horizontal"
      aria-label={api.text.find('console.resize')}
      aria-valuemin={CONSOLE_LOWEST_HEIGHT}
      aria-valuemax={CONSOLE_HIGHEST_HEIGHT}
      aria-valuenow={output.height}
      className="code-console-divider"
      onPointerDown={press}
      onPointerMove={move}
      onPointerUp={() => {
        drag.current = undefined;
      }}
      onKeyDown={pressKey}
    />
  );
}

function EntryRow({ api, entry }: { api: PluginApi; entry: ConsoleEntry }): ReactNode {
  const { block } = entry;
  return (
    <li className="code-console-entry" data-kind={entry.kind}>
      {block === undefined ? (
        entry.words
      ) : (
        <button
          type="button"
          className="code-console-link"
          onClick={() => {
            api.tools.showBlock(block);
          }}
        >
          {entry.words}
        </button>
      )}
    </li>
  );
}

/** The console under the code: what the program printed, block errors with their line, and the tool's notes. */
export function CodeConsolePanel({ api, output }: PanelProps): ReactNode {
  if (!output.isShown) return null;
  const find = (key: string) => api.text.find(key);
  return (
    <section
      className="code-console"
      aria-label={find('console.title')}
      style={{ height: output.height }}
    >
      <Divider api={api} output={output} />
      <div className="code-console-head">
        <h3 className="rbs-tool-heading">{find('console.title')}</h3>
        <button type="button" className="rbs-tool-quiet" onClick={output.clear}>
          {find('console.clear')}
        </button>
        <button
          type="button"
          className="rbs-tool-quiet code-console-close"
          aria-label={find('console.hide')}
          data-tip={find('console.hide')}
          onClick={() => {
            output.setIsShown(false);
          }}
        >
          <Icon name="close" />
        </button>
      </div>
      <ol role="log" className="code-console-entries" dir="ltr">
        {output.entries.length === 0 && (
          <li className="code-console-entry">{find('console.empty')}</li>
        )}
        {output.entries.map((entry, index) => (
          <EntryRow key={index} api={api} entry={entry} />
        ))}
      </ol>
    </section>
  );
}
