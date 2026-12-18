import type { ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { RubricScore } from '../rubric-scores';

// Sizes in the chart's own units; the chart scales to its card.
const SIZE = 300;
const CENTER = SIZE / 2;
const RADIUS = 96;
const LABEL_RADIUS = 122;
const RINGS = [0.25, 0.5, 0.75, 1];
// The edge stands for this many kinds, or more if one area has more, so one block doesn't fill an axis.
const LEAST_EDGE = 4;

// The point at `part` of the way out along axis `index` of `count`, starting at the top and going clockwise.
function pointAt(index: number, count: number, part: number): { x: number; y: number } {
  const angle = (index / count) * 2 * Math.PI - Math.PI / 2;
  return {
    x: CENTER + Math.cos(angle) * RADIUS * part,
    y: CENTER + Math.sin(angle) * RADIUS * part,
  };
}

function ringPoints(count: number, part: number): string {
  return Array.from({ length: count }, (_unused, index) => {
    const { x, y } = pointAt(index, count, part);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
}

function AxisLabel({ index, count, words }: { index: number; count: number; words: string }) {
  const { x, y } = pointAt(index, count, LABEL_RADIUS / RADIUS);
  const anchor = Math.abs(x - CENTER) < 1 ? 'middle' : x > CENTER ? 'start' : 'end';
  return (
    <text x={x} y={y} textAnchor={anchor} dominantBaseline="middle">
      {words}
    </text>
  );
}

type RadarProps = { api: PluginApi; scores: readonly RubricScore[] };

// Screen readers skip the picture and read the same scores from this table.
function ScoreTable({ api, scores }: RadarProps): ReactNode {
  return (
    <table className="statistics-hidden">
      <caption>{api.text.find('rubric.caption')}</caption>
      <tbody>
        {scores.map(({ area, kinds }) => (
          <tr key={area}>
            <th scope="row">{api.text.find(`rubric.areas.${area}`)}</th>
            <td>{kinds}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** A radar chart of the rubric: one axis per area, as far out as the kinds of block the project uses from it. */
export function RubricRadar({ api, scores }: RadarProps): ReactNode {
  const edge = Math.max(LEAST_EDGE, ...scores.map(({ kinds }) => kinds));
  const count = scores.length;
  const shape = scores
    .map(({ kinds }, index) => {
      const { x, y } = pointAt(index, count, kinds / edge);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <>
      <svg
        className="statistics-radar"
        viewBox={`0 0 ${String(SIZE)} ${String(SIZE)}`}
        aria-hidden="true"
      >
        {RINGS.map((part) => (
          <polygon key={part} className="statistics-radar-ring" points={ringPoints(count, part)} />
        ))}
        <polygon className="statistics-radar-shape" points={shape} />
        {scores.map(({ area }, index) => (
          <AxisLabel
            key={area}
            index={index}
            count={count}
            words={api.text.find(`rubric.areas.${area}`)}
          />
        ))}
      </svg>
      <ScoreTable api={api} scores={scores} />
    </>
  );
}
