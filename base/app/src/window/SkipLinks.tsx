import type { ReactNode } from 'react';
import type { FindText } from '../find-text';

// The page's address says which screen shows, so a skip link moves focus itself and leaves the address alone.
function SkipLink({ to, words }: { to: string; words: string }): ReactNode {
  return (
    <a
      href={`#${to}`}
      onClick={(event) => {
        event.preventDefault();
        document.getElementById(to)?.focus();
      }}
    >
      {words}
    </a>
  );
}

/** The links a keyboard reaches first, past the toolbar to the blocks, the stage and the run controls. */
export function SkipLinks(props: { findText: FindText; hasStage: boolean }): ReactNode {
  const { findText, hasStage } = props;
  return (
    <div className="rbs-skip-links">
      <SkipLink to="rbs-workspace" words={findText('window.skipToBlocks')} />
      {hasStage && <SkipLink to="rbs-stage" words={findText('window.skipToStage')} />}
      <SkipLink to="run-controls" words={findText('window.skipToRunControls')} />
    </div>
  );
}
