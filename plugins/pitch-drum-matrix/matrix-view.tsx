import { useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { PluginApi, ToolProps, ToolWindow } from '@rbs/plugin-api';
import type { ToolsService } from '../tools/services';
import { MatrixGrid } from './matrix-grid';
import { clearMarks, markCell, matrixBlocks, readMatrix } from './matrix-model';
import type { Matrix } from './matrix-model';
import { playRow, useMatrixPlayer } from './use-matrix-player';

const TOOL_STYLE: CSSProperties = { display: 'grid', gap: 12, padding: 12, overflowX: 'auto' };
const ROW_STYLE: CSSProperties = { display: 'flex', flexWrap: 'wrap', gap: 8 };

function startMatrix(api: PluginApi, toolWindow: ToolWindow): Matrix {
  const tools = api.services.get<ToolsService>('tools');
  return readMatrix(tools.listSetup(api.program.read(), toolWindow.openedFrom));
}

// One edit step for every row's blocks, so one undo takes them all back (05 §4.3).
function makeMatrixBlocks(api: PluginApi, matrix: Matrix): void {
  const blocks = matrixBlocks(matrix);
  if (blocks.length === 0) return;
  const tools = api.services.get<ToolsService>('tools');
  api.program.apply(
    tools.addStackStep(api.program.read(), blocks, 'pitch-drum-matrix.steps.makeDrums'),
  );
}

type ButtonsProps = {
  api: PluginApi;
  isPlaying: boolean;
  hasMarks: boolean;
  togglePlay: () => void;
  make: () => void;
  clear: () => void;
};

function MatrixButtons(props: ButtonsProps): ReactNode {
  const { api, hasMarks } = props;
  return (
    <div style={ROW_STYLE}>
      <button type="button" aria-pressed={props.isPlaying} onClick={props.togglePlay}>
        {api.text.find(props.isPlaying ? 'stop' : 'play')}
      </button>
      <button type="button" disabled={!hasMarks} onClick={props.make}>
        {api.text.find('makeBlocks')}
      </button>
      <button type="button" disabled={!hasMarks} onClick={props.clear}>
        {api.text.find('clear')}
      </button>
    </div>
  );
}

/** The Pitch-Drum Matrix tool: pick the drum each pitch plays, hear it, and write blocks that play each pitch as its drum. */
export function MatrixView({ api, toolWindow }: ToolProps): ReactNode {
  const [matrix, setMatrix] = useState(() => startMatrix(api, toolWindow));
  const player = useMatrixPlayer(api, matrix);
  const hasMarks = matrix.drumOfRow.some((drum) => drum !== undefined);
  const mark = (row: number, drum: string) => {
    const marked = markCell(matrix, row, drum);
    setMatrix(marked);
    playRow(api, marked, row);
    toolWindow.setUnsavedWork(marked.drumOfRow.some((rowDrum) => rowDrum !== undefined));
  };
  return (
    <div style={TOOL_STYLE}>
      <MatrixButtons
        api={api}
        isPlaying={player.playingRow !== undefined}
        hasMarks={hasMarks}
        togglePlay={player.togglePlay}
        make={() => {
          makeMatrixBlocks(api, matrix);
          toolWindow.setUnsavedWork(false);
        }}
        clear={() => {
          setMatrix(clearMarks(matrix));
          toolWindow.setUnsavedWork(false);
        }}
      />
      <MatrixGrid api={api} matrix={matrix} playingRow={player.playingRow} mark={mark} />
    </div>
  );
}
