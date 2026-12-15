import { useState } from 'react';
import type { ReactNode } from 'react';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import './code.css';
import { joinCode } from '../write-code';
import { CodeEditor } from './code-editor';
import { CodeLines } from './code-lines';
import { HowToWrite } from './how-to-write';
import { useCodeLines } from './use-code-lines';

function copyCode(api: PluginApi, code: string): void {
  navigator.clipboard.writeText(code).then(
    () => {
      api.announce('copied');
    },
    () => {
      api.notify('cantCopy', { kind: 'warning' });
    },
  );
}

type ViewButtonsProps = { api: PluginApi; code: string; hasLines: boolean; edit: () => void };

function ViewButtons({ api, code, hasLines, edit }: ViewButtonsProps): ReactNode {
  return (
    <div role="toolbar" aria-label={api.text.find('title')} className="rbs-tool-row">
      <button
        type="button"
        disabled={!hasLines}
        onClick={() => {
          copyCode(api, code);
        }}
      >
        {api.text.find('copy')}
      </button>
      <button type="button" onClick={edit}>
        {api.text.find('edit')}
      </button>
    </div>
  );
}

/** The Code tool: the project's stacks as JavaScript. A click on a line shows its block; Edit code changes the blocks. */
export function CodeView({ api, toolWindow }: ToolProps): ReactNode {
  const { lines, tops } = useCodeLines(api);
  const [isEditing, setIsEditing] = useState(false);
  const code = joinCode(lines);
  const edit = () => {
    setIsEditing(true);
  };
  if (isEditing) {
    const close = () => {
      setIsEditing(false);
    };
    return (
      <div className="rbs-tool-stack code-tool">
        <CodeEditor api={api} toolWindow={toolWindow} code={code} tops={tops} close={close} />
        <HowToWrite api={api} />
      </div>
    );
  }
  return (
    <div className="rbs-tool-stack code-tool">
      <ViewButtons api={api} code={code} hasLines={lines.length > 0} edit={edit} />
      {lines.length === 0 ? (
        <p className="rbs-tool-box">{api.text.find('noStacks')}</p>
      ) : (
        <CodeLines api={api} lines={lines} />
      )}
      <HowToWrite api={api} />
    </div>
  );
}
