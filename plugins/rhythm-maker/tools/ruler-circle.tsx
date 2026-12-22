import { fractionToText } from '@rbs/plugin-api';
import type { KeyboardEvent, ReactNode } from 'react';
import { arcPath, pieceTurns, pointAt, ringOf } from '../circle-geometry';
import type { PieceTurns, Ring } from '../circle-geometry';
import { soundName } from '../rulers';
import type { Ruler } from '../rulers';
import { pieceState, stepsOfKey } from './ruler-row';
import type { Words } from './ruler-row';

const SIZE = 320;
// A piece's length is written on it only when there is room: more than 0.25 radians, on a ring over 20 px.
const SMALLEST_LABELLED_TURN = 0.25 / (2 * Math.PI);
const THINNEST_LABELLED_RING = 20;
// The start mark sits just outside the outer ring, at the top, pointing the way the rulers play.
const START_MARK_GAP = 5;
const START_MARK_SIZE = 4;

type RulerCircleProps = {
  rulers: Ruler[];
  lit: ReadonlyMap<number, number>;
  words: Words;
  onPlay: (index: number, ruler: Ruler) => void;
  onPiece: (index: number, piece: number) => void;
  onMoveEnd: (index: number, piece: number, steps: number) => void;
};

type ArcProps = {
  props: RulerCircleProps;
  ruler: Ruler;
  index: number;
  ring: Ring;
  piece: number;
  turns: PieceTurns;
};

function pressOnKey(event: KeyboardEvent, press: () => void): void {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  press();
}

function arcClass(ruler: Ruler, index: number, piece: number): string {
  const classes = ['rhythm-maker-arc'];
  if (ruler.cells[piece]?.isRest === true) classes.push('is-rest');
  // Neighbouring pieces and neighbouring rings take turns between two shades.
  if ((index + piece) % 2 === 1) classes.push('is-shaded');
  return classes.join(' ');
}

function PieceArc({ props, ruler, index, ring, piece, turns }: ArcProps): ReactNode {
  const cell = ruler.cells[piece];
  if (cell === undefined) return null;
  const value = fractionToText(cell.value);
  const label = { drum: soundName(ruler), number: piece + 1, value };
  const hasRoom =
    turns.to - turns.from > SMALLEST_LABELLED_TURN &&
    ring.outer - ring.inner > THINNEST_LABELLED_RING;
  const place = pointAt(ring, (ring.inner + ring.outer) / 2, (turns.from + turns.to) / 2);
  const press = () => {
    props.onPiece(index, piece);
  };
  return (
    <g
      role="button"
      tabIndex={0}
      className={arcClass(ruler, index, piece)}
      data-state={pieceState(props.lit.get(index), piece)}
      aria-label={props.words(cell.isRest ? 'restCell' : 'cell', label)}
      onClick={press}
      onKeyDown={(event) => {
        pressOnKey(event, press);
        const steps = stepsOfKey(event);
        if (steps !== 0) props.onMoveEnd(index, piece, steps);
      }}
    >
      <path d={arcPath(ring, turns)} />
      {hasRoom && (
        <text x={place.x} y={place.y} textAnchor="middle" dominantBaseline="central">
          {value}
        </text>
      )}
    </g>
  );
}

function StartMark({ ring }: { ring: Ring }): ReactNode {
  const y = ring.middle - ring.outer - START_MARK_GAP;
  const x = ring.middle;
  const points = [
    `${x - START_MARK_SIZE},${y - START_MARK_SIZE}`,
    `${x + START_MARK_SIZE},${y}`,
    `${x - START_MARK_SIZE},${y + START_MARK_SIZE}`,
  ];
  return <polygon className="rhythm-maker-start" points={points.join(' ')} aria-hidden="true" />;
}

function RulerRing(arc: Omit<ArcProps, 'ring' | 'piece' | 'turns'>): ReactNode {
  const ring = ringOf(arc.index, arc.props.rulers.length, SIZE);
  return pieceTurns(arc.ruler).map((turns, piece) => (
    <PieceArc key={piece} {...arc} ring={ring} piece={piece} turns={turns} />
  ));
}

/** The circular view: a ring for each ruler, its pieces as arcs that go clockwise from the top, each pressed like a piece of the ruler. */
export function RulerCircle(props: RulerCircleProps): ReactNode {
  const { rulers, words } = props;
  return (
    <div className="rhythm-maker-circle rbs-tool-box">
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} role="group" aria-label={words('circle')}>
        <g className="rhythm-maker-rings">
          {rulers.map((ruler, index) => (
            <RulerRing key={index} props={props} ruler={ruler} index={index} />
          ))}
          {rulers.length > 0 && <StartMark ring={ringOf(rulers.length - 1, rulers.length, SIZE)} />}
        </g>
      </svg>
      <div className="rbs-tool-row" role="group" aria-label={words('ringOrder')}>
        <span>{words('ringOrder')}</span>
        {rulers.map((ruler, index) => (
          <button
            key={index}
            type="button"
            className="rhythm-maker-play"
            aria-pressed={props.lit.has(index)}
            onClick={() => {
              props.onPlay(index, ruler);
            }}
          >
            {words(props.lit.has(index) ? 'stopRuler' : 'playRuler', { drum: soundName(ruler) })}
          </button>
        ))}
      </div>
    </div>
  );
}
