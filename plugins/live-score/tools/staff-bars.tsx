import type { BarLine } from '../bars';
import { timeX } from '../timeline';

// A bar line sits just before its note's accidental; the bar's number sits above the staff.
const BEFORE_NOTE = 16;
const NUMBER_ABOVE = 4;

/** A staff's bar lines, from its top line to its bottom line, each with its bar's number. */
export function StaffBars({
  barLines,
  top,
  bottom,
}: {
  barLines: BarLine[];
  top: number;
  bottom: number;
}) {
  return barLines.map(({ at, bar }) => {
    const x = timeX(at) - BEFORE_NOTE;
    return (
      <g key={bar} className="live-score-bar">
        <line x1={x} x2={x} y1={top} y2={bottom} />
        <text x={x} y={top - NUMBER_ABOVE} textAnchor="middle">
          {bar}
        </text>
      </g>
    );
  });
}
