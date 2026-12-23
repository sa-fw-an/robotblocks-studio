import type { ReactNode } from 'react';
import type { TurtleMoved } from '../read-messages';
import { CLEF_LINES } from '../turtle-clef-plan';
import type { PlannedMove } from '../turtle-clef-plan';
import { moveWords, numberText } from '../move-words';
import { moveLabel } from '../note-labels';
import type { Labels } from '../note-labels';
import { addToPath, fitViewBox, growArea, NO_AREA, NO_PATH, pathLinesOf } from '../turtle-path';
import { PathDrawing } from './path-drawing';
import { NAME_WIDTH } from './staff-name';
import { TurtlePoses } from './turtle-pose';

// How far apart the turtle clef's lines are, in pixels, with room for a number above each stem.
const CLEF_LINE_GAP = 28;
// Room above the top line and below the bottom line, in pixels.
const CLEF_MARGIN = 24;

const HEAD_RADIUS = 4;
const BIG_HEAD_RADIUS = 10;
const STEM_LENGTH = 14;
const ARROW_SIZE = 3;
// A turn's stem bends at its top into a short sideways arm, like ↱ for right and ↰ for left.
const TURN_ARM = 7;
const NUMBER_GAP = 3;
// A grace move is drawn smaller, as music draws grace notes.
const GRACE_SCALE = 0.6;
// The way each line's stem arrow points: up for forward, down for back, left and right for turns.
const ARROW_POINTS: Record<string, [number, number][]> = {
  forward: [
    [-1, 1],
    [0, 0],
    [1, 1],
  ],
  back: [
    [-1, -1],
    [0, 0],
    [1, -1],
  ],
  left: [
    [1, -1],
    [0, 0],
    [1, 1],
  ],
  right: [
    [-1, -1],
    [0, 0],
    [-1, 1],
  ],
};

// Under the bottom line's margin, a band for the turtle poses.
const POSE_BAND = 20;
const POSE_BELOW_MARGIN = 6;
const LAST_LINE_Y = CLEF_MARGIN + (CLEF_LINES.length - 1) * CLEF_LINE_GAP;
const POSE_Y = LAST_LINE_Y + CLEF_MARGIN + POSE_BELOW_MARGIN;
const CLEF_HEIGHT = LAST_LINE_Y + CLEF_MARGIN + POSE_BAND;
// Each line's name sits level with its line, at the right of the name column, just before the staff.
const NAME_RIGHT_GAP = 6;
// The floor plan sits at the left of the name cell, centred on the middle line. The lines carry
// into the name cell only after it, so it never covers a line or a line's name.
const FLOOR_PLAN_SIZE = 44;
const FLOOR_PLAN_LEFT = 6;
const FLOOR_PLAN_GAP = 8;
const NAME_LINES_LEFT = FLOOR_PLAN_LEFT + FLOOR_PLAN_SIZE + FLOOR_PLAN_GAP;

function clefLineY(line: number): number {
  return CLEF_MARGIN + line * CLEF_LINE_GAP;
}

function ClefLineNames({ words }: { words: (key: string) => string }) {
  return (
    <svg className="live-score-clef" width={NAME_WIDTH} height={CLEF_HEIGHT} aria-hidden>
      {CLEF_LINES.map((name, line) => (
        <g key={name}>
          <line
            className="live-score-line"
            x1={NAME_LINES_LEFT}
            x2={NAME_WIDTH}
            y1={clefLineY(line)}
            y2={clefLineY(line)}
          />
          <text
            className="live-score-line-name"
            x={NAME_WIDTH - NAME_RIGHT_GAP}
            y={clefLineY(line)}
            dominantBaseline="central"
          >
            {words(`clefLines.${name}`)}
          </text>
        </g>
      ))}
    </svg>
  );
}

/** The floor plan: the turtle's whole path so far in a small box, as a dance score shows each dancer's. */
function FloorPlan({ moves }: { moves: readonly TurtleMoved[] }) {
  const lines = pathLinesOf(moves);
  const viewBox = fitViewBox(growArea(NO_AREA, lines));
  return (
    <div
      className="live-score-floor-plan"
      style={{ left: FLOOR_PLAN_LEFT, top: clefLineY(2) - FLOOR_PLAN_SIZE / 2 }}
    >
      <PathDrawing path={addToPath(NO_PATH, lines)} viewBox={viewBox} size={FLOOR_PLAN_SIZE} />
    </div>
  );
}

type TurtleClefSignProps = { words: (key: string) => string; moves: readonly TurtleMoved[] };

/** The turtle clef's sign: its lines carried into the name column, each named by its kind of move, and the floor plan. */
export function TurtleClefSign({ words, moves }: TurtleClefSignProps) {
  return (
    <>
      <ClefLineNames words={words} />
      <FloorPlan moves={moves} />
    </>
  );
}

function Arrow({ x, y, line }: { x: number; y: number; line: number }) {
  const shape = ARROW_POINTS[CLEF_LINES[line] ?? ''] ?? [];
  const points = shape.map(([dx, dy]) => `${x + dx * ARROW_SIZE},${y + dy * ARROW_SIZE}`);
  return <polyline className="live-score-arrow" points={points.join(' ')} />;
}

// Forward and back go straight up; a turn bends sideways at the top, an arc curves there. The
// arrows show the turtle's own left and right, so they never mirror in right to left.
function stemPath(move: TurtleMoved, armX: number): string {
  const tipY = String(-STEM_LENGTH);
  if (move.kind === 'arc') return `M 0 0 Q 0 ${tipY} ${String(armX)} ${tipY}`;
  return `M 0 0 V ${tipY} H ${String(armX)}`;
}

// A move's stem with its arrow, and its number above, in the same place for every kind of move.
function StemMove({ move, line }: { move: TurtleMoved; line: number }) {
  const tipY = -STEM_LENGTH;
  const side = CLEF_LINES[line];
  const armX = side === 'left' ? -TURN_ARM : side === 'right' ? TURN_ARM : 0;
  const amount = move.kind === 'arc' ? move.angle : move.amount;
  return (
    <>
      <path className="live-score-move-stem" d={stemPath(move, armX)} />
      <Arrow x={armX} y={tipY} line={line} />
      <circle className="live-score-head" r={HEAD_RADIUS} />
      <text className="live-score-number" y={tipY - NUMBER_GAP - ARROW_SIZE}>
        {numberText(amount)}
      </text>
    </>
  );
}

// Set heading is a large head with the degrees inside; set x/y and bezier are two stacked heads, x over y.
function SetMove({ move }: { move: TurtleMoved }) {
  const isPlace = move.kind === 'setXY' || move.kind === 'bezier';
  const heads = isPlace ? [move.x, move.y] : [move.heading];
  const firstY = isPlace ? -BIG_HEAD_RADIUS : 0;
  return heads.map((value, index) => {
    const y = firstY + index * 2 * BIG_HEAD_RADIUS;
    return (
      <g key={index}>
        <circle className="live-score-big-head" cy={y} r={BIG_HEAD_RADIUS} />
        <text className="live-score-number is-inside" y={y} dominantBaseline="central">
          {numberText(value)}
        </text>
      </g>
    );
  });
}

function MoveNote({ planned, labels }: { planned: PlannedMove; labels: Labels }) {
  const { move, line, x, isGrace } = planned;
  const isSet = CLEF_LINES[line] === 'set';
  const scale = isGrace ? ` scale(${String(GRACE_SCALE)})` : '';
  return (
    <g
      role="button"
      className="live-score-note"
      data-block={move.block}
      data-move={move.kind}
      data-x={x}
      aria-label={moveLabel(labels, move)}
      transform={`translate(${String(x)} ${String(clefLineY(line))})${scale}`}
    >
      <title>{moveWords(move, labels.words)}</title>
      {isSet ? <SetMove move={move} /> : <StemMove move={move} line={line} />}
    </g>
  );
}

/** A thread's turtle clef, drawn by run time: five lines, one kind of move per line. */
export function TurtleClef(props: { moves: PlannedMove[]; width: number; labels: Labels }) {
  const { moves, width, labels } = props;
  return (
    <svg className="live-score-staff" width={width} height={CLEF_HEIGHT}>
      {CLEF_LINES.map((name, line) => (
        <line
          key={name}
          className="live-score-line"
          x1={0}
          x2={width}
          y1={clefLineY(line)}
          y2={clefLineY(line)}
        />
      ))}
      {moves.map((planned, index): ReactNode => (
        <MoveNote key={index} planned={planned} labels={labels} />
      ))}
      <TurtlePoses moves={moves} y={POSE_Y} />
    </svg>
  );
}
