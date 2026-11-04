import { grandStaffEnds } from '../staff-symbols';
import type { StaffRange } from '../staff-layout';

/** Where a grand staff's system line joins its two staves, in the name cell, just before the clefs. */
export const SYSTEM_LINE_X = 72;
// The brace sits just left of the system line, this wide.
const BRACE_WIDTH = 8;
const BRACE_GAP = 3;

// A brace as two curves meeting in a point at its middle, from the top line to the bottom line.
function bracePath(top: number, bottom: number): string {
  const right = SYSTEM_LINE_X - BRACE_GAP;
  const left = right - BRACE_WIDTH;
  const middle = (top + bottom) / 2;
  const height = bottom - top;
  const upper = `M ${String(right)} ${String(top)} C ${String(left)} ${String(top + height * 0.05)} ${String(right - 1)} ${String(middle - height * 0.15)} ${String(left)} ${String(middle)}`;
  const lower = `C ${String(right - 1)} ${String(middle + height * 0.15)} ${String(left)} ${String(bottom - height * 0.05)} ${String(right)} ${String(bottom)}`;
  return `${upper} ${lower}`;
}

/** A grand staff's brace and the system line that joins its two staves at their start. */
export function GrandBrace({ range }: { range: StaffRange }) {
  const { top, bottom } = grandStaffEnds(range);
  return (
    <g data-system="grand">
      <path className="live-score-brace" d={bracePath(top, bottom)} />
      <line
        className="live-score-system-line"
        x1={SYSTEM_LINE_X}
        x2={SYSTEM_LINE_X}
        y1={top}
        y2={bottom}
      />
    </g>
  );
}
