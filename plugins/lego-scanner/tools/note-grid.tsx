import { useSyncExternalStore } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { DrumsNamesService } from '../../drums/services';
import type { MusicKeyService, MusicPitchesService } from '../../music/services';
import type { Row } from '../write-blocks';
import { columnSeconds } from './use-sweep-player';
import type { Scanner } from './use-scanner';

type Place = { row: number; column: number };

const ARROW_MOVES: Record<string, Place> = {
  ArrowUp: { row: -1, column: 0 },
  ArrowDown: { row: 1, column: 0 },
  ArrowLeft: { row: 0, column: -1 },
  ArrowRight: { row: 0, column: 1 },
};
const PERCENT = 100;

// A drum by its name; a pitch as it is written: spelled for the project's key, in the person's pitch names, like `ti♭ 4` in F major.
export function rowLabel(api: PluginApi, row: Row | undefined): string {
  if (row === undefined) return '';
  if ('drum' in row) {
    const names = api.services.find<DrumsNamesService>('drums.names');
    return names?.nameOf(`drums.${row.drum}`) ?? row.drum;
  }
  const semitones = api.services.get<MusicPitchesService>('music.pitches').semitonesOf(row);
  if (semitones === undefined) return `${row.name} ${String(row.octave)}`;
  return api.services.get<MusicKeyService>('music.key').pitchWordsInProjectKey(semitones);
}

function keepInside(number: number, count: number): number {
  return Math.min(Math.max(number, 0), count - 1);
}

// Arrow keys move the focus from cell to cell; Space and Enter switch the cell on or off.
function onCellKey(event: KeyboardEvent<HTMLElement>, place: Place, scanner: Scanner): void {
  if (event.key === ' ' || event.key === 'Enter') {
    event.preventDefault();
    scanner.toggle(place.row, place.column);
    return;
  }
  const move = ARROW_MOVES[event.key];
  if (move === undefined) return;
  event.preventDefault();
  const row = keepInside(place.row + move.row, scanner.cells.length);
  const column = keepInside(place.column + move.column, scanner.columnCount);
  const cells = event.currentTarget.parentElement;
  cells?.querySelector<HTMLElement>(`[data-cell="${String(row)}:${String(column)}"]`)?.focus();
}

type PartProps = { api: PluginApi; scanner: Scanner };
type CellProps = PartProps & { place: Place; isOn: boolean };

function Cell({ api, scanner, place, isOn }: CellProps): ReactNode {
  const name = api.text
    .find('cell')
    .replace('{pitch}', rowLabel(api, scanner.rows[place.row]))
    .replace('{column}', String(place.column + 1))
    .replace('{state}', api.text.find(isOn ? 'on' : 'off'));
  // Only the first cell is a Tab stop; the arrow keys reach the others.
  const isFirst = place.row === 0 && place.column === 0;
  return (
    <div
      role="button"
      tabIndex={isFirst ? 0 : -1}
      className="lego-scanner-cell"
      data-cell={`${String(place.row)}:${String(place.column)}`}
      aria-pressed={isOn}
      aria-label={name}
      onClick={() => {
        scanner.toggle(place.row, place.column);
      }}
      onKeyDown={(event) => {
        onCellKey(event, place, scanner);
      }}
    />
  );
}

function SweepLine({ api, scanner }: PartProps): ReactNode {
  const column = scanner.player.playingColumn;
  if (column === undefined) return null;
  const left = ((column + 1) * PERCENT) / scanner.columnCount;
  const style = { left: `${String(left)}%`, transitionDuration: `${String(columnSeconds(api))}s` };
  return <div className="lego-scanner-sweep" style={style} aria-hidden="true" />;
}

function Cells({ api, scanner }: PartProps): ReactNode {
  const layout = {
    gridTemplateColumns: `repeat(${String(scanner.columnCount)}, 1fr)`,
    gridTemplateRows: `repeat(${String(scanner.cells.length)}, 1fr)`,
  };
  return (
    <div
      className="lego-scanner-cells"
      role="group"
      aria-label={api.text.find('grid')}
      style={layout}
    >
      {scanner.cells.flatMap((cellsInRow, row) =>
        cellsInRow.map((isOn, column) => (
          <Cell
            key={`${String(row)}:${String(column)}`}
            api={api}
            scanner={scanner}
            place={{ row, column }}
            isOn={isOn}
          />
        )),
      )}
    </div>
  );
}

// The live camera, else the chosen picture, at the chosen zoom around its middle, as the scan reads it.
function BoardPicture({ api, scanner }: PartProps): ReactNode {
  const style = { transform: `scale(${String(scanner.zoom / PERCENT)})` };
  if (scanner.live.isLive) {
    return (
      <video
        ref={scanner.live.video}
        className="lego-scanner-picture"
        style={style}
        aria-label={api.text.find('livePicture')}
        autoPlay
        muted
        playsInline
      />
    );
  }
  if (scanner.picture === undefined) return null;
  return (
    <img
      className="lego-scanner-picture"
      style={style}
      src={scanner.picture.url}
      alt={api.text.find('picture')}
    />
  );
}

/** The picture with the grid over it: a row for each pitch, high at the top, then each drum, a column for each 1/8 note. */
export function NoteGrid({ api, scanner }: PartProps): ReactNode {
  const isEmpty = scanner.picture === undefined && !scanner.live.isLive;
  // The rows are named again as soon as the project's key changes.
  const musicKey = api.services.get<MusicKeyService>('music.key');
  useSyncExternalStore(musicKey.listenToKeyChanges, musicKey.spellingNow);
  // A picture reads left to right in every language, so the grid is never mirrored.
  return (
    <div className="lego-scanner-frame" dir="ltr">
      <ul className="lego-scanner-names" aria-hidden="true">
        {scanner.rows.map((row, index) => (
          <li key={index}>{rowLabel(api, row)}</li>
        ))}
      </ul>
      <div className={isEmpty ? 'lego-scanner-board is-empty' : 'lego-scanner-board'}>
        <BoardPicture api={api} scanner={scanner} />
        <Cells api={api} scanner={scanner} />
        <SweepLine api={api} scanner={scanner} />
      </div>
    </div>
  );
}
