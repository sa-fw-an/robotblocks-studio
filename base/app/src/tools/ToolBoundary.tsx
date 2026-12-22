import type { ReactNode } from 'react';
import { FailureBoundary } from '../window/FailureBoundary';

type ToolBoundaryProps = {
  failedWords: string;
  closeWords: string;
  reopenWords: string;
  copyWords: string;
  copyDetails: (error: unknown) => void;
  close: () => void;
  children: ReactNode;
};

/** Keeps a tool that throws from taking the window down: it says "This tool stopped working", with Reopen, Close and Copy error details. */
export function ToolBoundary(props: ToolBoundaryProps): ReactNode {
  const { failedWords, closeWords, reopenWords, close } = props;
  return (
    <FailureBoundary
      fallback={(tryAgain, error) => (
        <div className="rbs-tool-failed" role="alert">
          <p>{failedWords}</p>
          <button type="button" onClick={tryAgain}>
            {reopenWords}
          </button>
          <button type="button" onClick={close}>
            {closeWords}
          </button>
          <button
            type="button"
            onClick={() => {
              props.copyDetails(error);
            }}
          >
            {props.copyWords}
          </button>
        </div>
      )}
    >
      {props.children}
    </FailureBoundary>
  );
}
