import type { ReactNode } from 'react';
import { staffHeight, staffLines, stepY } from '../staff-layout';
import type { Clef, StaffRange } from '../staff-layout';

/** How wide the column of staff names is, in pixels. It stays in view while the timeline scrolls. */
export const NAME_WIDTH = 112;

// Each clef sign is drawn centred on the line it names: G4 for treble, F3 for bass.
const CLEF_SIGNS = [
  { sign: '𝄞', line: 32, isTreble: true },
  { sign: '𝄢', line: 24, isTreble: false },
];
// The clef sits at the right of the name column, where the staff begins.
const CLEF_X = NAME_WIDTH - 18;
const CLEF_FONT_SIZE = 30;
// The pitch staff's instrument name sits under its lines, at the start of the name cell.
const INSTRUMENT_X = 6;
const INSTRUMENT_BELOW = 13;
// A percussion clef is two thick bars across the middle three lines, B4 two steps either side.
const PERCUSSION_TOP = 36;
const PERCUSSION_BOTTOM = 32;
const PERCUSSION_BAR_WIDTH = 3;
const PERCUSSION_BARS_X = [CLEF_X - 4, CLEF_X + 2];

function shownSigns(clef: Clef) {
  if (clef === 'grand') return CLEF_SIGNS;
  return CLEF_SIGNS.filter(({ isTreble }) => isTreble === (clef === 'treble'));
}

// The staff's lines carry on into the name column, under the clef.
function NameLines({ clef, range }: { clef: Clef; range: StaffRange }) {
  return staffLines(clef).map((line) => (
    <line
      key={line}
      className="live-score-line"
      x1={0}
      x2={NAME_WIDTH}
      y1={stepY(range, line)}
      y2={stepY(range, line)}
    />
  ));
}

/** The drum staff's percussion clef. */
export function PercussionSign({ clef, range }: { clef: 'treble' | 'line'; range: StaffRange }) {
  const top = stepY(range, PERCUSSION_TOP);
  return (
    <svg className="live-score-clef" width={NAME_WIDTH} height={staffHeight(range)} aria-hidden>
      <NameLines clef={clef} range={range} />
      {PERCUSSION_BARS_X.map((x) => (
        <rect
          key={x}
          className="live-score-head"
          x={x}
          y={top}
          width={PERCUSSION_BAR_WIDTH}
          height={stepY(range, PERCUSSION_BOTTOM) - top}
        />
      ))}
    </svg>
  );
}

/** The pitch staff's clef. */
export function ClefSign(props: { clef: Clef; range: StaffRange; instrument?: string }) {
  const { clef, range, instrument } = props;
  const lowestLine = Math.min(...staffLines(clef));
  return (
    <svg className="live-score-clef" width={NAME_WIDTH} height={staffHeight(range)} aria-hidden>
      <NameLines clef={clef} range={range} />
      {instrument !== undefined && (
        <text
          className="live-score-instrument"
          x={INSTRUMENT_X}
          y={stepY(range, lowestLine) + INSTRUMENT_BELOW}
        >
          {instrument}
        </text>
      )}
      {shownSigns(clef).map(({ sign, line }) => (
        <text
          key={line}
          className="live-score-clef-sign"
          x={CLEF_X}
          y={stepY(range, line)}
          fontSize={CLEF_FONT_SIZE}
          dominantBaseline="central"
        >
          {sign}
        </text>
      ))}
    </svg>
  );
}

/** One staff: its name cell, which stays in view, and its drawing along the timeline. */
export function StaffRow(props: {
  thread: number;
  name: string;
  sign: ReactNode;
  kind: string;
  children: ReactNode;
}) {
  return (
    <div className="live-score-row" data-staff={props.kind} data-thread={props.thread}>
      <div className="live-score-name" style={{ width: NAME_WIDTH }}>
        {props.sign}
        <span className="live-score-thread">{props.name}</span>
      </div>
      {props.children}
    </div>
  );
}
