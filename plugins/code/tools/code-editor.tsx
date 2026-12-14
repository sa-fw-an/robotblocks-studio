import { useState } from 'react';
import type { ReactNode } from 'react';
import type { PluginApi, ToolWindow } from '@rbs/plugin-api';
import { makeBlocksFromCode } from '../make-blocks';

type CodeEditorProps = {
  api: PluginApi;
  toolWindow: ToolWindow;
  // The code as the blocks write it now. It moves on when the project changes during editing.
  code: string;
  close: () => void;
};

type ButtonsProps = {
  api: PluginApi;
  isStale: boolean;
  makeBlocks: () => void;
  cancel: () => void;
};

function EditorButtons({ api, isStale, makeBlocks, cancel }: ButtonsProps): ReactNode {
  return (
    <div role="toolbar" aria-label={api.text.find('title')} className="rbs-tool-row">
      <button type="button" className="rbs-tool-main" disabled={isStale} onClick={makeBlocks}>
        {api.text.find('makeBlocks')}
      </button>
      <button type="button" onClick={cancel}>
        {api.text.find('cancel')}
      </button>
    </div>
  );
}

type StaleProps = { api: PluginApi; loadNewCode: () => void; replaceAnyway: () => void };

// The blocks changed while the person edited, so Make blocks would undo that change without a word.
function StaleNotice({ api, loadNewCode, replaceAnyway }: StaleProps): ReactNode {
  return (
    <div role="alert" className="code-problem rbs-tool-stack">
      <p>{api.text.find('blocksChanged')}</p>
      <div className="rbs-tool-row">
        <button type="button" onClick={loadNewCode}>
          {api.text.find('loadNewCode')}
        </button>
        <button type="button" onClick={replaceAnyway}>
          {api.text.find('replaceAnyway')}
        </button>
      </div>
    </div>
  );
}

function ProblemLine({ problem }: { problem: string | undefined }): ReactNode {
  if (problem === undefined) return null;
  return (
    <p role="alert" className="code-problem">
      {problem}
    </p>
  );
}

/** Edits the code as plain text. Make blocks turns it back into the project's stacks. */
export function CodeEditor({ api, toolWindow, code, close }: CodeEditorProps): ReactNode {
  const [startCode, setStartCode] = useState(code);
  const [text, setText] = useState(code);
  const [problem, setProblem] = useState<string | undefined>();
  const changeText = (newText: string) => {
    setText(newText);
    setProblem(undefined);
    toolWindow.setUnsavedWork(newText !== startCode);
  };
  const stopEditing = () => {
    toolWindow.setUnsavedWork(false);
    close();
  };
  const makeBlocks = () => {
    // The same code as the blocks write gives the same blocks, so new ids would only add an undo step.
    if (text === code) {
      stopEditing();
      return;
    }
    const found = makeBlocksFromCode(api, text);
    if (found === undefined) stopEditing();
    else setProblem(found);
  };
  const loadNewCode = () => {
    setStartCode(code);
    setText(code);
    setProblem(undefined);
    toolWindow.setUnsavedWork(false);
  };
  const isStale = code !== startCode;
  return (
    <>
      <EditorButtons api={api} isStale={isStale} makeBlocks={makeBlocks} cancel={stopEditing} />
      {isStale && <StaleNotice api={api} loadNewCode={loadNewCode} replaceAnyway={makeBlocks} />}
      <ProblemLine problem={problem} />
      <EditorText api={api} text={text} changeText={changeText} />
    </>
  );
}

function EditorText(props: { api: PluginApi; text: string; changeText: (text: string) => void }) {
  return (
    <textarea
      className="code-lines"
      dir="ltr"
      spellCheck={false}
      aria-label={props.api.text.find('editLabel')}
      value={props.text}
      onChange={(event) => {
        props.changeText(event.target.value);
      }}
    />
  );
}
