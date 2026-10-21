import { Component } from 'react';
import type { ReactNode } from 'react';

// A sign, not a word, so it is the same in every language.
const FAILED_SIGN = '!';

type PieceBoundaryProps = { failedLabel: string; children: ReactNode };

/** Keeps a piece that throws from taking the window down: only that piece becomes a "!" (09 §14). */
// React catches drawing errors only in a class component, so this one is a class.
export class PieceBoundary extends Component<PieceBoundaryProps, { hasFailed: boolean }> {
  override state = { hasFailed: false };

  static getDerivedStateFromError(): { hasFailed: boolean } {
    return { hasFailed: true };
  }

  override render(): ReactNode {
    if (!this.state.hasFailed) return this.props.children;
    return (
      <span className="rbs-piece-failed" role="img" aria-label={this.props.failedLabel}>
        {FAILED_SIGN}
      </span>
    );
  }
}
