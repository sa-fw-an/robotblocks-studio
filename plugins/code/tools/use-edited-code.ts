import { useState } from 'react';
import type { BlockId, PluginApi, ToolWindow } from '@rbs/plugin-api';
import { makeBlocksFromCode } from '../make-blocks';
import type { LineProblem } from '../make-blocks';

/** What editing starts from, and how it ends. */
export type EditParts = {
  api: PluginApi;
  toolWindow: ToolWindow;
  // The code as the blocks write it now. It moves on when the project changes during editing.
  code: string;
  // The top of each stack the code is written from, which moves on with the code.
  tops: BlockId[];
  // The text editing starts from: the blocks' code, or an example.
  startText: string;
  close: () => void;
};

// Cancel asks first when there is typed code to lose.
function useCancelQuestion(hasTyped: boolean, stopEditing: () => void) {
  const [isAskingToCancel, setIsAskingToCancel] = useState(false);
  return {
    isAskingToCancel,
    cancel: () => {
      if (hasTyped) setIsAskingToCancel(true);
      else stopEditing();
    },
    answerCancel: (isYes: boolean) => {
      setIsAskingToCancel(false);
      if (isYes) stopEditing();
    },
  };
}

/** The text being edited, Make blocks' problem, and the changes editing can make. */
export function useEditedCode({ api, toolWindow, code, tops, startText, close }: EditParts) {
  const [startCode, setStartCode] = useState(code);
  // The stacks the code was written from, so `stack2` still means that stack after the blocks change.
  const [startTops, setStartTops] = useState(tops);
  const [text, setText] = useState(startText);
  const [problem, setProblem] = useState<LineProblem | undefined>();
  const stopEditing = () => {
    toolWindow.setUnsavedWork(false);
    close();
  };
  const hasTyped = text !== startText && text !== startCode;
  const cancelQuestion = useCancelQuestion(hasTyped, stopEditing);
  const makeBlocks = (): boolean => {
    // The same code as the blocks write gives the same blocks, so new ids would only add an undo step.
    const found = text === code ? undefined : makeBlocksFromCode(api, text, startTops);
    setProblem(found);
    if (found === undefined) stopEditing();
    return found === undefined;
  };
  const showText = (newText: string, hasUnsavedWork: boolean) => {
    setText(newText);
    setProblem(undefined);
    toolWindow.setUnsavedWork(hasUnsavedWork);
  };
  const loadNewCode = () => {
    setStartCode(code);
    setStartTops(tops);
    showText(code, false);
  };
  return {
    text,
    problem,
    setProblem,
    isStale: code !== startCode,
    changeText: (newText: string) => {
      showText(newText, newText !== startCode);
    },
    ...cancelQuestion,
    makeBlocks,
    loadNewCode,
  };
}

/** Everything the editor's parts read and do. */
export type EditedCode = ReturnType<typeof useEditedCode>;
