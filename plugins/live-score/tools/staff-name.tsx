import type { ReactNode } from 'react';
import { SIGN_WIDTH } from '../change-room';
import { staffHeight, staffLines, stepY } from '../staff-layout';
import type { Clef, StaffRange } from '../staff-layout';
import { BASS_CLEF_DOTS, BASS_CLEF_OUTLINE, TREBLE_CLEF_OUTLINE } from '../staff-glyphs';
import { clefPlaces, outlineTransform } from '../staff-symbols';
import type { ClefPlace } from '../staff-symbols';
import { SIGNATURES_X } from '../timeline';
import { GrandBrace, SYSTEM_LINE_X } from './grand-brace';
import { KeyInForce } from './key-in-force';
import type { KeyPlace } from './staff-signatures';

const CLEF_X = 82;
// The key in force sits as far after the clef as the timeline's first key signature does, with room
// for seven signs, the most a key signature has.
const CLEF_TO_TIMELINE = 30;
const KEY_X = CLEF_X + CLEF_TO_TIMELINE + SIGNATURES_X;
const MOST_KEY_SIGNS = 7;
/** How wide the column of staff names is, in pixels. It stays in view while the timeline scrolls. */
export const NAME_WIDTH = KEY_X + MOST_KEY_SIGNS * SIGN_WIDTH;
// The pitch staff's instrument name sits under its lines, at the start of the name cell.
const INSTRUMENT_X = 6;
const INSTRUMENT_BELOW = 13;
// A percussion clef is two thick bars across the middle three lines, B4 two steps either side.
const PERCUSSION_TOP = 36;
const PERCUSSION_BOTTOM = 32;
const PERCUSSION_BAR_WIDTH = 3;
const PERCUSSION_BARS_X = [CLEF_X + 8, CLEF_X + 14];

// The staff's lines carry on into the name column, under the clef; a grand staff's start at its system line.
function NameLines({ clef, range }: { clef: Clef; range: StaffRange }) {
  return staffLines(clef).map((line) => (
    <line
      key={line}
      className="live-score-line"
      x1={clef === 'grand' ? SYSTEM_LINE_X : 0}
      x2={NAME_WIDTH}
      y1={stepY(range, line)}
      y2={stepY(range, line)}
    />
  ));
}

// A clef drawn from its outline, anchored on the line it names, so it lines up at any size.
function ClefShape({ shape, y }: ClefPlace) {
  const transform = outlineTransform(CLEF_X, y);
  if (shape === 'treble') {
    return (
      <path
        className="live-score-clef-sign"
        data-clef="treble"
        d={TREBLE_CLEF_OUTLINE}
        transform={transform}
      />
    );
  }
  return (
    <g className="live-score-clef-sign" data-clef="bass" transform={transform}>
      <path d={BASS_CLEF_OUTLINE} />
      {BASS_CLEF_DOTS.ys.map((dotY) => (
        <circle key={dotY} cx={BASS_CLEF_DOTS.x} cy={dotY} r={BASS_CLEF_DOTS.radius} />
      ))}
    </g>
  );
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

type ClefSignProps = { clef: Clef; range: StaffRange; keys: KeyPlace[]; instrument?: string };

/** The pitch staff's clef, and the key in force where the view starts. */
export function ClefSign({ clef, range, keys, instrument }: ClefSignProps) {
  const lowestLine = Math.min(...staffLines(clef));
  return (
    <svg className="live-score-clef" width={NAME_WIDTH} height={staffHeight(range)} aria-hidden>
      <NameLines clef={clef} range={range} />
      {clef === 'grand' && <GrandBrace range={range} />}
      {instrument !== undefined && (
        <text
          className="live-score-instrument"
          x={INSTRUMENT_X}
          y={stepY(range, lowestLine) + INSTRUMENT_BELOW}
        >
          {instrument}
        </text>
      )}
      {clefPlaces(clef, range).map(({ shape, y }) => (
        <ClefShape key={shape} shape={shape} y={y} />
      ))}
      <KeyInForce places={keys} clef={clef} range={range} x={KEY_X} />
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
