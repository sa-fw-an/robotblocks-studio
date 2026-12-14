import type { ReactNode } from 'react';
import type { ToolProps } from '@rbs/plugin-api';
import './code.css';
import { CodeLines } from './code-lines';
import { useCodeLines } from './use-code-lines';

/** The Code tool: the project's stacks as JavaScript. A click on a line shows its block. */
export function CodeView({ api }: ToolProps): ReactNode {
  const lines = useCodeLines(api);
  const copy = () => {
    const text = `${lines.map((line) => line.text).join('\n')}\n`;
    navigator.clipboard.writeText(text).then(
      () => {
        api.announce('copied');
      },
      () => {
        api.notify('cantCopy', { kind: 'warning' });
      },
    );
  };
  return (
    <div className="rbs-tool-stack code-tool">
      <div role="toolbar" aria-label={api.text.find('title')} className="rbs-tool-row">
        <button type="button" onClick={copy} disabled={lines.length === 0}>
          {api.text.find('copy')}
        </button>
      </div>
      {lines.length === 0 ? (
        <p className="rbs-tool-box">{api.text.find('noStacks')}</p>
      ) : (
        <CodeLines api={api} lines={lines} />
      )}
    </div>
  );
}
