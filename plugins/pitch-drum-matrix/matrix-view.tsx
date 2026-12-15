import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { BlockId, PluginApi, ToolProps, ToolWindow } from '@rbs/plugin-api';
import type { MusicKeyService, MusicPitchesService } from '../music/services';
import type { ToolsService } from '../tools/services';
import { MatrixGrid } from './matrix-grid';
import { clearMarks, markCell, matrixBlocks, readMatrix } from './matrix-model';
import type { Matrix } from './matrix-model';
import { marksToSave, restoreMarks } from './saved-marks';
import { playRow, useMatrixPlayer } from './use-matrix-player';

const SCROLL_STYLE: CSSProperties = { overflowX: 'auto' };

// The window keeps the marks for its tool block, so opening it again from that block brings them back.
function useKeptMatrix(api: PluginApi, toolWindow: ToolWindow) {
  const [matrix, setMatrix] = useState(() => {
    const tools = api.services.get<ToolsService>('tools');
    const setup = readMatrix(tools.listSetup(api.program.read(), toolWindow.openedFrom));
    return restoreMarks(toolWindow.savedWork, setup);
  });
  // Opening the tool is no change, and only the newest 20 kept works stay, so only a change is saved.
  const isOpening = useRef(true);
  useEffect(() => {
    if (isOpening.current) {
      isOpening.current = false;
      return;
    }
    toolWindow.saveWork(marksToSave(matrix));
  }, [matrix]);
  return { matrix, setMatrix };
}

// One edit step for every row's blocks, so one undo takes them all back.
function makeMatrixBlocks(api: PluginApi, matrix: Matrix, toolBlock: BlockId | undefined): void {
  const blocks = matrixBlocks(matrix, {
    pitches: api.services.get<MusicPitchesService>('music.pitches'),
    key: api.services.get<MusicKeyService>('music.key'),
  });
  if (blocks.length === 0) return;
  const tools = api.services.get<ToolsService>('tools');
  api.program.apply(
    tools.addStackStep(api.program.read(), blocks, 'pitch-drum-matrix.steps.makeDrums', toolBlock),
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
    <div className="rbs-tool-row">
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
  const { matrix, setMatrix } = useKeptMatrix(api, toolWindow);
  const player = useMatrixPlayer(api, matrix);
  const hasMarks = matrix.drumOfRow.some((drum) => drum !== undefined);
  const mark = (row: number, drum: string) => {
    const marked = markCell(matrix, row, drum);
    setMatrix(marked);
    playRow(api, marked, row);
    toolWindow.setUnsavedWork(marked.drumOfRow.some((rowDrum) => rowDrum !== undefined));
  };
  return (
    <div className="rbs-tool-stack" style={SCROLL_STYLE}>
      <MatrixButtons
        api={api}
        isPlaying={player.playingRow !== undefined}
        hasMarks={hasMarks}
        togglePlay={player.togglePlay}
        make={() => {
          makeMatrixBlocks(api, matrix, toolWindow.openedFrom);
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
