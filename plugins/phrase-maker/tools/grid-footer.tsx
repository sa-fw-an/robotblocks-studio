import { fractionToText } from '@rbs/plugin-api';
import type { ReactNode } from 'react';
import { tupletCount } from '../grid';
import { fillWords } from './fill-words';
import { ColumnWidths, columnWidth, isPicked } from './grid-columns';
import type { DrawnGridProps } from './grid-columns';
import { changeLengthByKey } from './length-keys';
import { NoteEnd } from './note-end';

// The lyrics row: a box under each note for the words sung on it.
function LyricsRow(props: DrawnGridProps): ReactNode {
  const { words } = props;
  return (
    <tr className="phrase-maker-lyrics">
      <td>
        <span className="phrase-maker-label">{words('lyrics')}</span>
      </td>
      {props.grid.columns.map((column, columnIndex) => (
        <td key={columnIndex}>
          <input
            type="text"
            dir="auto"
            style={{ width: columnWidth(column, props.stretch) }}
            value={column.lyric ?? ''}
            aria-label={fillWords(words('lyricOf'), { number: columnIndex + 1 })}
            onChange={(event) => {
              props.onLyric(columnIndex, event.currentTarget.value);
            }}
          />
        </td>
      ))}
    </tr>
  );
}

function ValueRow(props: DrawnGridProps): ReactNode {
  return (
    <tr className="phrase-maker-values">
      <td>
        <span className="phrase-maker-label" />
      </td>
      {props.grid.columns.map((column, columnIndex) => {
        const value = fractionToText(column.value);
        const tuplet = tupletCount(column.value);
        return (
          <td key={columnIndex}>
            <button
              type="button"
              className="phrase-maker-value"
              style={{ width: columnWidth(column, props.stretch) }}
              aria-pressed={isPicked(props.selection, 'column', columnIndex)}
              aria-label={fillWords(props.words('column'), { number: columnIndex + 1, value })}
              onClick={() => {
                props.onSelect({ kind: 'column', index: columnIndex });
              }}
              onKeyDown={(event) => {
                changeLengthByKey(event, props, columnIndex);
              }}
            >
              {tuplet > 1 && <span className="phrase-maker-tuplet">{tuplet}</span>}
              {value}
            </button>
            <NoteEnd {...props} column={columnIndex} onDone={props.onChange} />
          </td>
        );
      })}
    </tr>
  );
}

/** The grid's footer: the lyrics, if they are on, and the note values, which pick a column. */
export function GridFooter(props: DrawnGridProps): ReactNode {
  // Only a layout table: each box and button names its own note.
  return (
    <table className="phrase-maker-grid" role="presentation">
      <ColumnWidths grid={props.grid} stretch={props.stretch} />
      <tbody>
        {props.grid.hasLyrics && <LyricsRow {...props} />}
        <ValueRow {...props} />
      </tbody>
    </table>
  );
}
