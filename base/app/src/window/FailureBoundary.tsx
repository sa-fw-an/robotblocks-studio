import { Component } from 'react';
import type { ReactNode } from 'react';

type FailureBoundaryProps = {
  // What shows instead; `tryAgain` draws the part again, and `error` is what it threw.
  fallback: (tryAgain: () => void, error: unknown) => ReactNode;
  children: ReactNode;
};

type FailureState = { hasFailed: boolean; error: unknown };

/** Keeps a part that throws while drawing, like a plugin's piece or tool, from taking the window down. */
// React catches drawing errors only in a class component, so this one is a class.
export class FailureBoundary extends Component<FailureBoundaryProps, FailureState> {
  override state: FailureState = { hasFailed: false, error: undefined };

  static getDerivedStateFromError(error: unknown): FailureState {
    return { hasFailed: true, error };
  }

  override render(): ReactNode {
    if (!this.state.hasFailed) return this.props.children;
    return this.props.fallback(() => {
      this.setState({ hasFailed: false, error: undefined });
    }, this.state.error);
  }
}
