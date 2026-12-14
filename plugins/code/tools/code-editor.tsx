import { useState } from 'react';
import type { ReactNode } from 'react';
import type { PluginApi, ToolWindow } from '@rbs/plugin-api';
import { makeBlocksFromCode } from '../make-blocks';

type CodeEditorProps = {
  api: PluginApi;
  toolWindow: ToolWindow;
  // The code as the blocks write it now, to tell whether the person changed anything.
  code: string;
  close: () => void;
};

function EditorButtons(props: { api: PluginApi; makeBlocks: () => void; cancel: () => void }) {
  return (
    <div role="toolbar" aria-label={props.api.text.find('title')} className="rbs-tool-row">
      <button type="button" className="rbs-tool-main" onClick={props.makeBlocks}>
        {props.api.text.find('makeBlocks')}
      </button>
      <button type="button" onClick={props.cancel}>
        {props.api.text.find('cancel')}
      </button>
    </div>
  );
}

/** Edits the code as plain text. Make blocks turns it back into the project's stacks. */
export function CodeEditor({ api, toolWindow, code, close }: CodeEditorProps): ReactNode {
  const [text, setText] = useState(code);
  const [problem, setProblem] = useState<string | undefined>();
  const stopEditing = () => {
    toolWindow.setUnsavedWork(false);
    close();
  };
  const makeBlocks = () => {
    const found = makeBlocksFromCode(api, text);
    if (found === undefined) stopEditing();
    else setProblem(found);
  };
  return (
    <>
      <EditorButtons api={api} makeBlocks={makeBlocks} cancel={stopEditing} />
      {problem !== undefined && (
        <p role="alert" className="code-problem">
          {problem}
        </p>
      )}
      <textarea
        className="code-lines"
        dir="ltr"
        spellCheck={false}
        aria-label={api.text.find('editLabel')}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setProblem(undefined);
          toolWindow.setUnsavedWork(event.target.value !== code);
        }}
      />
    </>
  );
}
