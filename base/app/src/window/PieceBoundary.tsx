import type { ReactNode } from 'react';
import { FailureBoundary } from './FailureBoundary';

// A sign, not a word, so it is the same in every language.
const FAILED_SIGN = '!';

type PieceBoundaryProps = { failedLabel: string; children: ReactNode };

/** Keeps a piece that throws from taking the window down: only that piece becomes a "!" (09 §14). */
export function PieceBoundary({ failedLabel, children }: PieceBoundaryProps): ReactNode {
  return (
    <FailureBoundary
      fallback={() => (
        <span className="rbs-piece-failed" role="img" aria-label={failedLabel}>
          {FAILED_SIGN}
        </span>
      )}
    >
      {children}
    </FailureBoundary>
  );
}
