import { useRef } from 'react';
import type { ReactNode, RefObject } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { LineProblem } from '../make-blocks';

/** What the gutter beside the text marks: a problem, the breakpoints, and the line a run paused at. */
export type GutterMarks = {
  problem: LineProblem | undefined;
  breakpoints: ReadonlySet<number>;
  pausedLine: number | undefined;
  toggleBreakpoint: (line: number) => void;
};

type EditorTextProps = GutterMarks & {
  api: PluginApi;
  text: string;
  changeText: (text: string) => void;
  textRef: RefObject<HTMLTextAreaElement | null>;
};

// A number for each line, beside the text box. A press on one sets or clears its breakpoint.
// They are out of the Tab order; the ⋯ menu sets a breakpoint on the cursor's line from the keyboard.
function LineNumbers({ api, count, marks }: { api: PluginApi; count: number; marks: GutterMarks }) {
  return Array.from({ length: count }, (_unused, index) => {
    const line = index + 1;
    const isProblem = marks.problem?.line === line;
    return (
      <button
        key={line}
        type="button"
        tabIndex={-1}
        aria-label={api.text.find('breakpoints.label').replace('{line}', String(line))}
        aria-pressed={marks.breakpoints.has(line)}
        data-problem={isProblem || undefined}
        data-paused={marks.pausedLine === line || undefined}
        title={isProblem ? marks.problem?.words : undefined}
        onClick={() => {
          marks.toggleBreakpoint(line);
        }}
      >
        {line}
      </button>
    );
  });
}

/** The code as plain text, with line numbers beside it that scroll along and carry its marks. */
export function EditorText(props: EditorTextProps): ReactNode {
  const { api, text, changeText, textRef } = props;
  const numbers = useRef<HTMLDivElement>(null);
  const lineCount = text.split('\n').length;
  return (
    <div className="code-edit-frame" dir="ltr">
      <div ref={numbers} className="code-line-numbers">
        <LineNumbers api={api} count={lineCount} marks={props} />
      </div>
      <textarea
        ref={textRef}
        className="code-lines code-edit-text"
        spellCheck={false}
        aria-label={api.text.find('editLabel')}
        aria-invalid={props.problem !== undefined}
        value={text}
        onChange={(event) => {
          changeText(event.target.value);
        }}
        onScroll={(event) => {
          if (numbers.current !== null) numbers.current.scrollTop = event.currentTarget.scrollTop;
        }}
      />
    </div>
  );
}

/** The line the text box's cursor is on, counted from 1. */
export function cursorLine(box: HTMLTextAreaElement): number {
  return box.value.slice(0, box.selectionStart).split('\n').length;
}
