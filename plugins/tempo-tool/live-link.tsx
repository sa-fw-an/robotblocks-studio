import type { ReactNode } from 'react';
import type { TempoTool } from './use-tempo-tool';

/** The switch that keeps the tool's tempo and the program's tempo blocks the same, also while the program plays. */
export function LiveLink({
  tool,
  find,
}: {
  tool: TempoTool;
  find: (key: string) => string;
}): ReactNode {
  return (
    <div className="tempo-tool-link">
      <label className="rbs-tool-row">
        <input
          type="checkbox"
          role="switch"
          checked={tool.isLinked}
          disabled={!tool.canLink}
          aria-describedby="tempo-tool-link-hint"
          onChange={(event) => {
            tool.link(event.target.checked);
          }}
        />
        {find('link')}
      </label>
      <p id="tempo-tool-link-hint">{find(tool.canLink ? 'linkHint' : 'linkNeedsBlocks')}</p>
    </div>
  );
}
