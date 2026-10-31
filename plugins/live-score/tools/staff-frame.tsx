import type { BarLine } from '../bars';
import { ledgerSteps, staffLines, stepY } from '../staff-layout';
import type { Clef, StaffRange } from '../staff-layout';
import { timeX } from '../timeline';

// A bar line sits just before its note's accidental; the bar's number sits above the staff.
const BEFORE_NOTE = 16;
const NUMBER_ABOVE = 4;
const LEDGER_HALF_WIDTH = 7;
// A note's faint tail starts just after its head.
const HEAD_HALF_WIDTH = 4.5;

/** Where a bar line is drawn for a bar starting at this run time: just before its note's accidental. */
export function barLineX(at: number): number {
  return timeX(at) - BEFORE_NOTE;
}

type StaffBarsProps = { barLines: BarLine[]; top: number; bottom: number };

/** A staff's bar lines, from its top line to its bottom line, each with its bar's number. */
export function StaffBars({ barLines, top, bottom }: StaffBarsProps) {
  return barLines.map(({ at, bar }) => {
    const x = barLineX(at);
    return (
      <g key={bar} className="live-score-bar">
        <line x1={x} x2={x} y1={top} y2={bottom} />
        <text x={x} y={top - NUMBER_ABOVE} textAnchor="middle" data-bar={bar}>
          {bar}
        </text>
      </g>
    );
  });
}

type StaffFrameProps = { clef: Clef; range: StaffRange; barLines: BarLine[]; width: number };

/** A staff's lines across the whole timeline, and its bar lines. */
export function StaffFrame({ clef, range, barLines, width }: StaffFrameProps) {
  const lineYs = staffLines(clef).map((line) => stepY(range, line));
  return (
    <>
      {lineYs.map((y) => (
        <line key={y} className="live-score-line" x1={0} x2={width} y1={y} y2={y} />
      ))}
      <StaffBars barLines={barLines} top={Math.min(...lineYs)} bottom={Math.max(...lineYs)} />
    </>
  );
}

type NotePlaceProps = { x: number; step: number; clef: Clef; range: StaffRange };

/** The short lines a head above or below the staff sits on. */
export function LedgerLines({ x, step, clef, range }: NotePlaceProps) {
  return ledgerSteps(step, clef).map((ledger) => (
    <line
      key={ledger}
      className="live-score-line"
      x1={x - LEDGER_HALF_WIDTH}
      x2={x + LEDGER_HALF_WIDTH}
      y1={stepY(range, ledger)}
      y2={stepY(range, ledger)}
    />
  ));
}

/** A faint line after a head, as long as the note sounds. */
export function NoteTail(props: { start: number; length: number; y: number }) {
  const { start, length, y } = props;
  return (
    <line
      className="live-score-tail"
      x1={timeX(start) + HEAD_HALF_WIDTH}
      x2={timeX(start + length)}
      y1={y}
      y2={y}
    />
  );
}
