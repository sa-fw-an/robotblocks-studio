import type { ReactNode } from 'react';
import { FailureBoundary } from '../window/FailureBoundary';

type ToolBoundaryProps = {
  failedWords: string;
  closeWords: string;
  reopenWords: string;
  close: () => void;
  children: ReactNode;
};

/** Keeps a tool that throws from taking the window down: it says "This tool stopped working", with Reopen and Close (09 §6.2). */
export function ToolBoundary(props: ToolBoundaryProps): ReactNode {
  const { failedWords, closeWords, reopenWords, close } = props;
  return (
    <FailureBoundary
      fallback={(tryAgain) => (
        <div className="rbs-tool-failed" role="alert">
          <p>{failedWords}</p>
          <button type="button" onClick={tryAgain}>
            {reopenWords}
          </button>
          <button type="button" onClick={close}>
            {closeWords}
          </button>
        </div>
      )}
    >
      {props.children}
    </FailureBoundary>
  );
}
