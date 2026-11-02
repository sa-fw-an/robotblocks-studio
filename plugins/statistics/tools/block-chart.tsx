import type { ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { PluginBar } from '../block-counts';

// Sizes in the chart's own units; the chart stretches to the window's width.
const VIEW_WIDTH = 360;
const LABEL_WIDTH = 130;
const COUNT_WIDTH = 40;
const ROW_HEIGHT = 24;
const BAR_HEIGHT = 16;
const BAR_ROUNDING = 3;
const GAP = 6;
// Moves a line of text down so it sits in the middle of its row.
const TEXT_DROP = 4;

function BarRow({ bar, index, most }: { bar: PluginBar; index: number; most: number }) {
  const middle = index * ROW_HEIGHT + ROW_HEIGHT / 2;
  const width = (bar.count / most) * (VIEW_WIDTH - LABEL_WIDTH - COUNT_WIDTH);
  return (
    <g>
      <text x={LABEL_WIDTH - GAP} y={middle + TEXT_DROP} textAnchor="end">
        {bar.title}
      </text>
      <rect
        className="statistics-bar"
        x={LABEL_WIDTH}
        y={middle - BAR_HEIGHT / 2}
        width={width}
        height={BAR_HEIGHT}
        rx={BAR_ROUNDING}
      />
      <text x={LABEL_WIDTH + width + GAP} y={middle + TEXT_DROP}>
        {bar.count}
      </text>
    </g>
  );
}

type ChartProps = { api: PluginApi; bars: readonly PluginBar[] };

// Screen readers skip the picture and read the same numbers from this table.
function BarTable({ api, bars }: ChartProps) {
  return (
    <table className="statistics-hidden">
      <caption>{api.text.find('usesCaption')}</caption>
      <thead>
        <tr>
          <th scope="col">{api.text.find('plugin')}</th>
          <th scope="col">{api.text.find('blocks')}</th>
        </tr>
      </thead>
      <tbody>
        {bars.map((bar) => (
          <tr key={bar.plugin}>
            <th scope="row">{bar.title}</th>
            <td>{bar.count}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** A bar for each plugin the project uses, as long as the number of its blocks, longest first. */
export function BlockChart({ api, bars }: ChartProps): ReactNode {
  const most = bars[0]?.count;
  if (most === undefined) return <p>{api.text.find('noBlocks')}</p>;
  return (
    <>
      <svg
        className="statistics-chart"
        viewBox={`0 0 ${String(VIEW_WIDTH)} ${String(bars.length * ROW_HEIGHT)}`}
        aria-hidden="true"
      >
        {bars.map((bar, index) => (
          <BarRow key={bar.plugin} bar={bar} index={index} most={most} />
        ))}
      </svg>
      <BarTable api={api} bars={bars} />
    </>
  );
}
