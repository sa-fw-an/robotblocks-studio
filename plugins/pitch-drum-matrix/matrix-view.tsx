import { useState } from 'react';
import type { ReactNode } from 'react';
import { applyAndShow, ToolActions, ToolStatusLine, useToolPlayer } from '@rbs/plugin-api';
import type { BlockId, PluginApi, ToolAction, ToolProps, ToolWindow } from '@rbs/plugin-api';
import type { MusicKeyService, MusicPitchesService } from '../music/services';
import type { ToolsService } from '../tools/services';
import { drumWords, MatrixGrid } from './matrix-grid';
import { clearMarks, markCell, matrixBlocks, readMatrix } from './matrix-model';
import type { Matrix } from './matrix-model';
import { pitchWords, playRow, playRows } from './matrix-sounds';
import './pitch-drum-matrix.css';
import { marksToSave, restoreMarks } from './saved-marks';

// The window keeps the marks for its tool block, so opening it again from that block brings them back.
function useKeptMatrix(api: PluginApi, toolWindow: ToolWindow) {
  const [matrix, setMatrix] = useState(() => {
    const tools = api.services.get<ToolsService>('tools');
    const setup = tools.listSetup(api.program.read(), toolWindow.openedFrom);
    const pitches = api.services.get<MusicPitchesService>('music.pitches');
    return restoreMarks(toolWindow.savedWork, readMatrix(setup, pitches));
  });
  const [isMade, setIsMade] = useState(false);
  // Only a change is kept: opening the tool is none.
  const keepMatrix = (next: Matrix) => {
    setMatrix(next);
    setIsMade(false);
    toolWindow.saveWork(marksToSave(next));
  };
  return { matrix, keepMatrix, isMade, setIsMade };
}

// One edit step for every row's blocks, so one undo takes them all back.
function makeMatrixBlocks(api: PluginApi, matrix: Matrix, toolBlock: BlockId | undefined): void {
  const blocks = matrixBlocks(matrix, {
    pitches: api.services.get<MusicPitchesService>('music.pitches'),
    key: api.services.get<MusicKeyService>('music.key'),
  });
  if (blocks.length === 0) return;
  const tools = api.services.get<ToolsService>('tools');
  applyAndShow(
    api,
    tools.addStackStep(api.program.read(), blocks, 'pitch-drum-matrix.steps.makeDrums', toolBlock),
  );
}

type Kept = ReturnType<typeof useKeptMatrix>;

function hasMarks(matrix: Matrix): boolean {
  return matrix.drumOfRow.some((drum) => drum !== undefined);
}

function playAction(api: PluginApi, isPlaying: boolean, togglePlay: () => void): ToolAction {
  return {
    name: 'play',
    label: api.text.find(isPlaying ? 'stop' : 'play'),
    icon: isPlaying ? 'stop' : 'play',
    act: togglePlay,
  };
}

function makeBlocksAction({ api, toolWindow }: ToolProps, { matrix, setIsMade }: Kept): ToolAction {
  return {
    name: 'makeBlocks',
    label: api.text.find('makeBlocks'),
    icon: 'blocks',
    isDisabled: !hasMarks(matrix),
    act: () => {
      makeMatrixBlocks(api, matrix, toolWindow.openedFrom);
      setIsMade(true);
    },
  };
}

function clearAction({ api }: ToolProps, { matrix, keepMatrix }: Kept): ToolAction {
  return {
    name: 'clear',
    label: api.text.find('clear'),
    icon: 'trash',
    isDisabled: !hasMarks(matrix),
    act: () => {
      keepMatrix(clearMarks(matrix));
    },
  };
}

// The words at the foot: the pitch playing now, that the blocks are made, which pitch plays which drum, or how to start.
function statusWords(
  api: PluginApi,
  { matrix, isMade }: Kept,
  playingRow: number | undefined,
): string {
  const playingPitch = playingRow === undefined ? undefined : matrix.pitches[playingRow];
  if (playingPitch !== undefined) {
    return api.text.find('playingStatus').replace('{pitch}', pitchWords(api, playingPitch));
  }
  if (isMade) return api.text.find('made');
  const pairs = matrix.pitches.flatMap((pitch, row) => {
    const drum = matrix.drumOfRow[row];
    if (drum === undefined) return [];
    const pair = api.text.find('pairStatus').replace('{pitch}', pitchWords(api, pitch));
    return [pair.replace('{drum}', drumWords(api, drum))];
  });
  return pairs.length === 0 ? api.text.find('emptyStatus') : pairs.join(' · ');
}

/** The Pitch-Drum Matrix tool: pick the drum each pitch plays, hear it, and write blocks that play each pitch as its drum. */
export function MatrixView(props: ToolProps): ReactNode {
  const { api, toolWindow } = props;
  const kept = useKeptMatrix(api, toolWindow);
  const { matrix, keepMatrix } = kept;
  const player = useToolPlayer();
  const mark = (row: number, drum: string) => {
    const marked = markCell(matrix, row, drum);
    keepMatrix(marked);
    playRow(api, marked, row);
  };
  const togglePlay = () => {
    if (player.isPlaying) player.stop();
    else player.play((showRow) => playRows(api, matrix, showRow));
  };
  return (
    <div className="rbs-tool-recipe">
      <ToolActions
        main={playAction(api, player.isPlaying, togglePlay)}
        others={[makeBlocksAction(props, kept)]}
        more={{ label: api.text.find('more'), items: [clearAction(props, kept)] }}
      />
      <div className="rbs-tool-recipe-body pitch-drum-matrix-body">
        <MatrixGrid api={api} matrix={matrix} playingRow={player.step} mark={mark} />
      </div>
      <ToolStatusLine words={statusWords(api, kept, player.step)} />
    </div>
  );
}
