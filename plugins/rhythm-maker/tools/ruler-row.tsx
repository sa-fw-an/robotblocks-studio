import { fractionToNumber, fractionToText } from '@rbs/plugin-api';
import type { ReactNode } from 'react';
import { soundName } from '../rulers';
import type { Ruler, RulerCell } from '../rulers';
import type { Tapping } from './use-tapping';

/** The tool's words by key, with values put into marks like `{drum}`. */
export type Words = (key: string, values?: Record<string, string | number>) => string;

type RulerRowProps = {
  ruler: Ruler;
  index: number;
  // How long this ruler is beside the longest one, from 0 to 1.
  share: number;
  litPiece: number | undefined;
  tapping: Tapping | undefined;
  words: Words;
  onPlay: () => void;
  onPiece: (piece: number) => void;
};

/** How long a ruler lasts, in whole notes. */
export function rulerLength(ruler: Ruler): number {
  return ruler.cells.reduce((total, cell) => total + fractionToNumber(cell.value), 0);
}

// A piece grows as long as it lasts, so the rulers line up in time; the CSS keeps it wide enough to press.
function pieceStyle(cell: RulerCell) {
  return { flexGrow: fractionToNumber(cell.value) };
}

/** What a piece of ruler `index` shows now: playing, counting in, listening for taps, or nothing. */
export function pieceState(
  shown: Pick<RulerRowProps, 'index' | 'litPiece' | 'tapping'>,
  piece: number,
): string | undefined {
  const { tapping } = shown;
  if (tapping?.ruler === shown.index && tapping.piece === piece) {
    return tapping.isListening ? 'listening' : 'counting';
  }
  return shown.litPiece === piece ? 'playing' : undefined;
}

/** One ruler: its play button and sound, then its pieces, each a button that splits, joins, rests or taps. */
export function RulerRow(props: RulerRowProps): ReactNode {
  const { ruler, words } = props;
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
      <div className="rhythm-maker-pieces" style={{ width: `${String(props.share * 100)}%` }}>
        {ruler.cells.map((cell, piece) => {
          const value = fractionToText(cell.value);
          const label = { drum: soundName(ruler), number: piece + 1, value };
          return (
            <button
              key={piece}
              type="button"
              className={cell.isRest ? 'rhythm-maker-piece is-rest' : 'rhythm-maker-piece'}
              data-state={pieceState(props, piece)}
              style={pieceStyle(cell)}
              aria-label={words(cell.isRest ? 'restCell' : 'cell', label)}
              onClick={() => {
                props.onPiece(piece);
              }}
            >
              {value}
            </button>
          );
        })}
      </div>
    </li>
  );
}
