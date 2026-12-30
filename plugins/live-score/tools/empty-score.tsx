import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';

/** What the Live score shows while there is no music to draw, or none it can condense. */
export function EmptyScore({ words }: { words: string }): ReactNode {
  return (
    <div className="rbs-tool-empty">
      <Icon name="scoreFile" />
      <p>{words}</p>
    </div>
  );
}
