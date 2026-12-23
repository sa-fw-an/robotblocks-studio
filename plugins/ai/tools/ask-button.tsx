import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';

type AskButtonProps = { words: string; onAsk: () => void };

/** Under an answer that offers something, one button that asks for it: a change, or the Builder with the learner's own words. */
export function AskButton({ words, onAsk }: AskButtonProps): ReactNode {
  return (
    <div className="ai-made">
      <div className="ai-made-row">
        <button type="button" className="rbs-tool-main" onClick={onAsk}>
          <Icon name="blocks" />
          {words}
        </button>
      </div>
    </div>
  );
}
