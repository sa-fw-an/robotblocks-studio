import type { ReactNode } from 'react';
import { ToolActions, ToolStatusLine } from '@rbs/plugin-api';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import './statistics.css';
import { BlockChart } from './block-chart';
import { PlayedNumbers } from './played-numbers';
import { RubricRadar } from './rubric-radar';
import { useStatistics } from './use-statistics';
import type { Statistics } from './use-statistics';

function statusWords(api: PluginApi, { bars, played }: Statistics): string {
  if (played === undefined) return api.text.find('counting');
  const total = bars.reduce((sum, bar) => sum + bar.count, 0);
  return api.text.find('total').replace('{count}', String(total));
}

function OrnamentLine({ api, count }: { api: PluginApi; count: number }): ReactNode {
  if (count === 0) return null;
  return (
    <ul className="statistics-numbers">
      <li>
        {api.text.find('ornaments')} <strong>{count}</strong>
      </li>
    </ul>
  );
}

/** The Statistics tool: which plugins' blocks the project uses, and what one silent run of it played and drew. */
export function StatisticsView({ api }: ToolProps): ReactNode {
  const find = (key: string) => api.text.find(key);
  const { statistics, refresh } = useStatistics(api);
  const { bars, played } = statistics;
  return (
    <div className="rbs-tool-recipe statistics">
      <ToolActions main={{ name: 'refresh', label: find('refresh'), icon: 'loop', act: refresh }} />
      <div className="rbs-tool-recipe-body">
        <div className="rbs-tool-split">
          <section aria-labelledby="statistics-uses" className="rbs-tool-card">
            <h3 id="statistics-uses" className="rbs-tool-heading">
              {find('uses')}
            </h3>
            <BlockChart api={api} bars={bars} />
            <OrnamentLine api={api} count={statistics.ornamentCount} />
          </section>
          <section aria-labelledby="statistics-played" className="rbs-tool-card">
            <h3 id="statistics-played" className="rbs-tool-heading">
              {find('played')}
            </h3>
            {played === undefined ? (
              <p className="statistics-muted">{find('counting')}</p>
            ) : (
              <PlayedNumbers api={api} played={played} />
            )}
          </section>
          <section aria-labelledby="statistics-rubric" className="rbs-tool-card statistics-wide">
            <h3 id="statistics-rubric" className="rbs-tool-heading">
              {find('rubric.title')}
            </h3>
            <RubricRadar api={api} scores={statistics.rubric} />
          </section>
        </div>
      </div>
      <ToolStatusLine words={statusWords(api, statistics)} />
    </div>
  );
}
