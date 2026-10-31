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
const CLEF_X = 8;
const CLEF_FONT_SIZE = 30;

function shownSigns(clef: Clef) {
  if (clef === 'grand') return CLEF_SIGNS;
  return CLEF_SIGNS.filter(({ isTreble }) => isTreble === (clef === 'treble'));
}

/** The pitch staff's clef, on the staff's lines carried into the name column. */
export function ClefSign({ clef, range }: { clef: Clef; range: StaffRange }) {
  return (
    <svg className="live-score-clef" width={NAME_WIDTH} height={staffHeight(range)} aria-hidden>
      {staffLines(clef).map((line) => (
        <line
          key={line}
          className="live-score-line"
          x1={0}
          x2={NAME_WIDTH}
          y1={stepY(range, line)}
          y2={stepY(range, line)}
        />
      ))}
      {shownSigns(clef).map(({ sign, line }) => (
        <text
          key={line}
          className="live-score-sign"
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
  name: string;
  sign: ReactNode;
  kind: string;
  children: ReactNode;
}) {
  return (
    <div className="live-score-row" data-staff={props.kind}>
      <div className="live-score-name" style={{ width: NAME_WIDTH }}>
        {props.sign}
        <span className="live-score-thread">{props.name}</span>
      </div>
      {props.children}
    </div>
  );
}
