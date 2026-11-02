import type { ReactNode } from 'react';
import type { ToolProps } from '@rbs/plugin-api';
import './statistics.css';
import { BlockChart } from './block-chart';
import { PlayedNumbers } from './played-numbers';
import { useStatistics } from './use-statistics';

/** The Statistics tool: which plugins' blocks the project uses, and what one silent run of it played and drew. */
export function StatisticsView({ api }: ToolProps): ReactNode {
  const { statistics, refresh } = useStatistics(api);
  const { bars, played } = statistics;
  return (
    <div className="rbs-tool-stack statistics">
      <div className="rbs-tool-row">
        <button type="button" onClick={refresh}>
          {api.text.find('refresh')}
        </button>
      </div>
      <section aria-labelledby="statistics-uses">
        <h3 id="statistics-uses">{api.text.find('uses')}</h3>
        <BlockChart api={api} bars={bars} />
      </section>
      <section aria-labelledby="statistics-played">
        <h3 id="statistics-played">{api.text.find('played')}</h3>
        {played === undefined ? (
          <p>{api.text.find('counting')}</p>
        ) : (
          <PlayedNumbers api={api} played={played} />
        )}
      </section>
    </div>
  );
}
