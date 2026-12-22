import { fractionToNumber, fractionToText } from '@rbs/plugin-api';
import type { KeyboardEvent, ReactNode } from 'react';
import type { DragKind } from '../drag-edits';
import { soundName } from '../rulers';
import type { Ruler, RulerCell } from '../rulers';
import { usePieceDrag } from './use-piece-drag';

/** The tool's words by key, with values put into marks like `{drum}`. */
export type Words = (key: string, values?: Record<string, string | number>) => string;

type RulerRowProps = {
  ruler: Ruler;
  index: number;
  // How long this ruler is beside the longest one, from 0 to 1.
  share: number;
  litPiece: number | undefined;
  // What a drag does in the mode now.
  dragKind: DragKind | undefined;
  smallestLength: number;
  words: Words;
  onPlay: () => void;
  onPiece: (piece: number) => void;
  onMoveEnd: (piece: number, steps: number) => void;
  onDragged: (ruler: Ruler) => void;
};

// A piece grows as long as it lasts, so the rulers line up in time; the CSS keeps it wide enough to press.
function pieceStyle(cell: RulerCell) {
  return { flexGrow: fractionToNumber(cell.value) };
}

/** What a piece shows now: playing, or nothing. */
export function pieceState(litPiece: number | undefined, piece: number): string | undefined {
  return litPiece === piece ? 'playing' : undefined;
}

/** The steps an arrow key moves a piece's end by: forwards is right, or left in a right-to-left language. */
export function stepsOfKey(event: KeyboardEvent): number {
  if (event.altKey || event.ctrlKey || event.metaKey) return 0;
  const isRightToLeft = getComputedStyle(event.currentTarget).direction === 'rtl';
  if (event.key === 'ArrowRight') return isRightToLeft ? -1 : 1;
  if (event.key === 'ArrowLeft') return isRightToLeft ? 1 : -1;
  return 0;
}

function PieceButton({ props, piece }: { props: RulerRowProps; piece: number }) {
  const cell = props.ruler.cells[piece];
  if (cell === undefined) return null;
  const value = fractionToText(cell.value);
  const label = { drum: soundName(props.ruler), number: piece + 1, value };
  return (
    <button
      type="button"
      className={cell.isRest ? 'rhythm-maker-piece is-rest' : 'rhythm-maker-piece'}
      data-state={pieceState(props.litPiece, piece)}
      style={pieceStyle(cell)}
      aria-label={props.words(cell.isRest ? 'restCell' : 'cell', label)}
      onClick={() => {
        props.onPiece(piece);
      }}
      onKeyDown={(event) => {
        const steps = stepsOfKey(event);
        if (steps === 0) return;
        event.preventDefault();
        props.onMoveEnd(piece, steps);
      }}
    >
      <span>{value}</span>
    </button>
  );
}

/** One ruler: its play button and sound, then its pieces, each a button that splits, joins, resizes or rests, by a click or a drag. */
export function RulerRow(props: RulerRowProps): ReactNode {
  const { ruler, words, dragKind, smallestLength, onDragged } = props;
  const drag = usePieceDrag({ ruler, kind: dragKind, smallestLength, onDone: onDragged });
  const isPlaying = props.litPiece !== undefined;
  return (
    <li className="rhythm-maker-ruler">
      <button
        type="button"
        className="rhythm-maker-play"
        aria-pressed={isPlaying}
        onClick={props.onPlay}
      >
        {words(isPlaying ? 'stopRuler' : 'playRuler', { drum: soundName(ruler) })}
      </button>
      <div
        className="rhythm-maker-pieces"
        data-drag={dragKind}
        style={{ width: `${String(props.share * 100)}%` }}
        {...drag.handlers}
      >
        {drag.shown.cells.map((_cell, piece) => (
          <PieceButton key={piece} props={{ ...props, ruler: drag.shown }} piece={piece} />
        ))}
      </div>
    </li>
  );
}
