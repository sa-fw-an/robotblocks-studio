import { memo } from 'react';
import type { BarLine } from '../bars';
import type { Labels } from '../note-labels';
import { ledgerSteps, staffLines, stepY } from '../staff-layout';
import type { Clef, StaffRange } from '../staff-layout';
import { timeX } from '../timeline';

// A bar line sits just before its note's accidental; the bar's number sits above the staff.
const BEFORE_NOTE = 16;
const NUMBER_ABOVE = 4;
const LEDGER_HALF_WIDTH = 7;
// A note's faint tail starts just after its head.
const HEAD_HALF_WIDTH = 4.5;

/** Where a bar line is drawn for a bar starting at this run time: just before its note's accidental, and before the room a key or meter change there takes. */
export function barLineX(at: number, room: number): number {
  return timeX(at) - BEFORE_NOTE - room;
}

// A bar's number is a button in the keyboard order that replays its bar.
function BarNumber({ x, top, bar, title }: { x: number; top: number; bar: number; title: string }) {
  return (
    <g
      role="button"
      className="live-score-note live-score-bar-number"
      data-bar={bar}
      data-x={x}
      aria-label={title}
    >
      <title>{title}</title>
      <text x={x} y={top - NUMBER_ABOVE} textAnchor="middle">
        {bar}
      </text>
    </g>
  );
}

type StaffBarProps = {
  x: number;
  bar: number;
  top: number;
  bottom: number;
  title: string;
  hasLine: boolean;
};

const StaffBar = memo(function StaffBar(props: StaffBarProps) {
  const { x, bar, top, bottom, title, hasLine } = props;
  return (
    <g className="live-score-bar">
      {hasLine && <line x1={x} x2={x} y1={top} y2={bottom} />}
      {bar > 0 && <BarNumber x={x} top={top} bar={bar} title={title} />}
    </g>
  );
});

type StaffBarsProps = { barLines: BarLine[]; top: number; bottom: number; labels: Labels };

/** A staff's bars, each with its number, and a line from its top line to its bottom line before every bar but the first. A pickup, bar 0, has no number, as sheet music writes it. */
export function StaffBars({ barLines, top, bottom, labels }: StaffBarsProps) {
  return barLines.map(({ at, bar, room }, index) => {
    const title = labels.words('playBar').replace('{bar}', String(bar));
    const place = { x: barLineX(at, room), bar, top, bottom, title };
    return <StaffBar key={bar} {...place} hasLine={index > 0} />;
  });
}

type StaffFrameProps = {
  clef: Clef;
  range: StaffRange;
  barLines: BarLine[];
  width: number;
  labels: Labels;
};

/** A staff's lines across the whole timeline, and its bars. */
export function StaffFrame({ clef, range, barLines, width, labels }: StaffFrameProps) {
  const lineYs = staffLines(clef).map((line) => stepY(range, line));
  return (
    <>
      {lineYs.map((y) => (
        <line key={y} className="live-score-line" x1={0} x2={width} y1={y} y2={y} />
      ))}
      <StaffBars
        barLines={barLines}
        top={Math.min(...lineYs)}
        bottom={Math.max(...lineYs)}
        labels={labels}
      />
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
