import { useState } from 'react';
import type { ReactNode } from 'react';
import type { BlockId, PluginApi, ToolWindow } from '@rbs/plugin-api';
import { makeBlocksFromCode } from '../make-blocks';
import { useLiveProblem } from './use-live-problem';

type CodeEditorProps = {
  api: PluginApi;
  toolWindow: ToolWindow;
  // The code as the blocks write it now. It moves on when the project changes during editing.
  code: string;
  // The top of each stack the code is written from, which moves on with the code.
  tops: BlockId[];
  close: () => void;
};

type ButtonsProps = {
  api: PluginApi;
  isStale: boolean;
  // Gives true once the blocks match the code.
  makeBlocks: () => boolean;
  cancel: () => void;
};

// Plays as the Play button does, and says why when no stack starts on Play.
async function playMadeBlocks(api: PluginApi): Promise<void> {
  const hasStarted = await api.tools.play();
  if (!hasStarted) api.notify('nothingPlays', { kind: 'warning' });
}

function EditorButtons({ api, isStale, makeBlocks, cancel }: ButtonsProps): ReactNode {
  const makeBlocksAndPlay = () => {
    if (makeBlocks()) void playMadeBlocks(api);
  };
  return (
    <div role="toolbar" aria-label={api.text.find('title')} className="rbs-tool-row">
      <button type="button" className="rbs-tool-main" disabled={isStale} onClick={makeBlocks}>
        {api.text.find('makeBlocks')}
      </button>
      <button type="button" disabled={isStale} onClick={makeBlocksAndPlay}>
        {api.text.find('makeBlocksAndPlay')}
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

type ProblemsProps = { api: PluginApi; text: string; problem: string | undefined };

// The live line stays on the page, so a screen reader hears each new problem once, politely.
// Make blocks' own problem says the same words, so the live one waits until that is gone.
function ProblemLines({ api, text, problem }: ProblemsProps): ReactNode {
  const liveProblem = useLiveProblem(api, text);
  return (
    <>
      {problem !== undefined && (
        <p role="alert" className="code-problem">
          {problem}
        </p>
      )}
      <p role="status" className="code-problem">
        {problem === undefined ? liveProblem : undefined}
      </p>
    </>
  );
}

/** Edits the code as plain text. Make blocks turns it back into the project's stacks. */
export function CodeEditor({ api, toolWindow, code, tops, close }: CodeEditorProps): ReactNode {
  const [startCode, setStartCode] = useState(code);
  // The stacks the code was written from, so `stack2` still means that stack after the blocks change.
  const [startTops, setStartTops] = useState(tops);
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
  const makeBlocks = (): boolean => {
    // The same code as the blocks write gives the same blocks, so new ids would only add an undo step.
    const found = text === code ? undefined : makeBlocksFromCode(api, text, startTops);
    if (found !== undefined) {
      setProblem(found);
      return false;
    }
    stopEditing();
    return true;
  };
  const loadNewCode = () => {
    setStartCode(code);
    setStartTops(tops);
    setText(code);
    setProblem(undefined);
    toolWindow.setUnsavedWork(false);
  };
  const isStale = code !== startCode;
  return (
    <>
      <EditorButtons api={api} isStale={isStale} makeBlocks={makeBlocks} cancel={stopEditing} />
      {isStale && <StaleNotice api={api} loadNewCode={loadNewCode} replaceAnyway={makeBlocks} />}
      <ProblemLines api={api} text={text} problem={problem} />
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
