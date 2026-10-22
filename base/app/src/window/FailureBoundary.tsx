import { Component } from 'react';
import type { ReactNode } from 'react';

type FailureBoundaryProps = {
  // What shows instead; `tryAgain` draws the part again.
  fallback: (tryAgain: () => void) => ReactNode;
  children: ReactNode;
};

/** Keeps a part that throws while drawing, like a plugin's piece or tool, from taking the window down (09 §14). */
// React catches drawing errors only in a class component, so this one is a class.
export class FailureBoundary extends Component<FailureBoundaryProps, { hasFailed: boolean }> {
  override state = { hasFailed: false };

  static getDerivedStateFromError(): { hasFailed: boolean } {
    return { hasFailed: true };
  }

  override render(): ReactNode {
    if (!this.state.hasFailed) return this.props.children;
    return this.props.fallback(() => {
      this.setState({ hasFailed: false });
    });
  }
}
