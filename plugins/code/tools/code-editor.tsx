import { useRef } from 'react';
import type { ReactNode, RefObject } from 'react';
import { DialogBox, ToolActions, ToolStatusLine } from '@rbs/plugin-api';
import type { BlockId, PluginApi, ToolAction, ToolActionsProps } from '@rbs/plugin-api';
import type { LineProblem } from '../make-blocks';
import { moreActions, playProject, runActions } from './code-actions';
import { CodeConsolePanel } from './code-console';
import { cursorLine, EditorText } from './editor-text';
import type { GutterMarks } from './editor-text';
import { HowToWrite } from './how-to-write';
import type { CodeConsole } from './use-code-console';
import { useEditedCode } from './use-edited-code';
import type { EditParts, EditedCode } from './use-edited-code';
import { useLiveProblem } from './use-live-problem';
import { playCode } from './play-code';
import { useBreakpoints } from './use-breakpoints';
import type { LineOf } from './use-run-output';
import type { RunNow } from './use-run-state';

type CodeEditorProps = EditParts & {
  output: CodeConsole;
  run: RunNow;
  lineOf: LineOf;
  setRunLines: (lines: Map<BlockId, number>) => void;
};

type StaleProps = { api: PluginApi; loadNewCode: () => void; replaceAnyway: () => void };

// The blocks changed while the person edited, so Make blocks would undo that change without a word.
function StaleNotice({ api, loadNewCode, replaceAnyway }: StaleProps): ReactNode {
  return (
    <div role="alert" className="rbs-tool-card code-stale">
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

function CancelQuestion({ api, answer }: { api: PluginApi; answer: (isYes: boolean) => void }) {
  return (
    <DialogBox
      role="alertdialog"
      title={api.text.find('title')}
      confirm={{
        words: api.text.find('cancelYes'),
        press: () => {
          answer(true);
        },
      }}
      cancel={{
        words: api.text.find('cancelNo'),
        press: () => {
          answer(false);
        },
      }}
    >
      <p>{api.text.find('cancelQuestion')}</p>
    </DialogBox>
  );
}

type Breakpoints = ReturnType<typeof useBreakpoints>;

// The ⋯ menu: Make blocks and play, a breakpoint on the cursor's line, then the menu both modes share.
function editorMore(props: CodeEditorProps, edited: EditedCode, marks: EditorMarks): ToolAction[] {
  const { api, output } = props;
  const find = (key: string) => api.text.find(key);
  const makeAndPlay: ToolAction = {
    name: 'makeAndPlay',
    label: find('makeBlocksAndPlay'),
    icon: 'play',
    isDisabled: edited.isStale,
    act: () => {
      if (edited.makeBlocks()) void playProject(api, output);
    },
  };
  const breakpoint: ToolAction = {
    name: 'breakpoint',
    label: find('breakpoints.atCursor'),
    icon: 'pause',
    act: () => {
      const box = marks.textRef.current;
      if (box !== null) marks.breakpoints.toggle(cursorLine(box));
    },
  };
  return [makeAndPlay, breakpoint, ...moreActions({ api, code: edited.text, output })];
}

type EditorMarks = { breakpoints: Breakpoints; textRef: RefObject<HTMLTextAreaElement | null> };

function editorActions(
  props: CodeEditorProps,
  edited: EditedCode,
  marks: EditorMarks,
): ToolActionsProps {
  const { api, output } = props;
  const find = (key: string) => api.text.find(key);
  const parts = { api, output, setRunLines: props.setRunLines, showProblem: edited.setProblem };
  const play = () => void playCode(parts, edited.text, marks.breakpoints.breakpoints);
  const actions = runActions(api, props.run.status, play);
  const make: ToolAction = {
    name: 'make',
    label: find('makeBlocks'),
    icon: 'blocks',
    isDisabled: edited.isStale,
    act: edited.makeBlocks,
  };
  const cancel: ToolAction = {
    name: 'cancel',
    label: find('cancel'),
    icon: 'close',
    act: edited.cancel,
  };
  return {
    main: actions.main,
    others: [...actions.others, make, cancel],
    more: { label: find('more'), items: editorMore(props, edited, marks) },
  };
}

// While paused at a block of the code, the status line says which line; else a live problem, or how to go on.
function statusLine(
  props: CodeEditorProps,
  pausedLine: number | undefined,
  liveProblem: LineProblem | undefined,
) {
  const find = (key: string) => props.api.text.find(key);
  if (pausedLine !== undefined)
    return { words: find('pausedAt').replace('{line}', String(pausedLine)) };
  if (liveProblem !== undefined) return { words: liveProblem.words, isProblem: true };
  return { words: find('editHint') };
}

type BodyProps = CodeEditorProps & {
  edited: EditedCode;
  marks: Omit<GutterMarks, 'toggleBreakpoint'>;
  breakpoints: Breakpoints;
  textRef: RefObject<HTMLTextAreaElement | null>;
};

function EditorBody({ api, output, edited, marks, breakpoints, textRef }: BodyProps): ReactNode {
  return (
    <div className="rbs-tool-recipe-body code-body">
      {edited.isStale && (
        <StaleNotice api={api} loadNewCode={edited.loadNewCode} replaceAnyway={edited.makeBlocks} />
      )}
      {edited.problem !== undefined && (
        <p role="alert" className="code-problem">
          {edited.problem.words}
        </p>
      )}
      <EditorText
        {...marks}
        api={api}
        text={edited.text}
        changeText={edited.changeText}
        textRef={textRef}
        toggleBreakpoint={breakpoints.toggle}
      />
      <CodeConsolePanel api={api} output={output} />
      <HowToWrite api={api} />
    </div>
  );
}

/** Edits the code as plain text. Make blocks turns it back into the project's stacks; Play runs it as it is. */
export function CodeEditor(props: CodeEditorProps): ReactNode {
  const { api, output, run } = props;
  const edited = useEditedCode(props);
  const liveProblem = useLiveProblem(api, edited.text);
  const breakpoints = useBreakpoints(api, edited.text, output);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const pausedLine = run.pausedAt === undefined ? undefined : props.lineOf(run.pausedAt);
  const marks = {
    problem: edited.problem ?? liveProblem,
    breakpoints: breakpoints.breakpoints,
    pausedLine,
  };
  const shownLiveProblem = edited.problem === undefined ? liveProblem : undefined;
  return (
    <div className="rbs-tool-recipe code-tool">
      <ToolActions {...editorActions(props, edited, { breakpoints, textRef })} />
      <EditorBody
        {...props}
        edited={edited}
        marks={marks}
        breakpoints={breakpoints}
        textRef={textRef}
      />
      <ToolStatusLine {...statusLine(props, pausedLine, shownLiveProblem)} />
      {edited.isAskingToCancel && <CancelQuestion api={api} answer={edited.answerCancel} />}
    </div>
  );
}
