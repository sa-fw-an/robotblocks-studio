import { useEffect, useState } from 'react';
import type { BlockId, PluginApi, ToolWindow } from '@rbs/plugin-api';
import type { SoundService } from '../../sound/services';
import { gridAsHtml } from '../export-grid';
import { toggleCell } from '../grid';
import type { Grid } from '../grid';
import { playRow, secondsOf } from '../playback';
import { readSetup } from '../read-setup';
import { makeSaveStep, placeBeside } from '../write-blocks';
import { downloadPage } from './download';
import type { Selection } from './grid-table';
import { usePreview } from './use-preview';

// Drums are an optional need: the drums plugin is on when its sounds are in the sound service (11 §6.1).
function hasDrums(sound: SoundService): boolean {
  return sound.listInstruments().some((name) => name.startsWith('drums.'));
}

// Marking a cell plays its sound, as in v3.
function playIfMarked(sound: SoundService, grid: Grid, column: number, row: number): void {
  const found = grid.rows[row];
  const marked = grid.columns[column];
  if (found === undefined || marked === undefined || !marked.marked.includes(row)) return;
  playRow(sound, found, secondsOf(marked.value));
}

// One click is one edit step, so one undo takes the whole phrase back (05 §4.3).
function saveGrid(api: PluginApi, grid: Grid, openedFrom: BlockId | undefined): void {
  const project = api.program.read();
  const actionWord = api.text.find('tool.actionName');
  api.program.apply(makeSaveStep(project, grid, actionWord, placeBeside(project, openedFrom)));
  api.announce('tool.saved');
}

function exportGrid(api: PluginApi, grid: Grid): void {
  const page = gridAsHtml(grid, api.text.find('title'), api.text.find('tool.hertz'));
  downloadPage(`${api.text.find('tool.fileName')}.html`, page);
}

/** The Phrase Maker's state and actions: the grid, the picked row or column, the preview, saving and export. */
export function usePhraseGrid(api: PluginApi, toolWindow: ToolWindow) {
  const sound = api.services.get<SoundService>('sound');
  const { openedFrom } = toolWindow;
  const [grid, setGrid] = useState(() =>
    readSetup(api.program.read(), openedFrom, hasDrums(sound)),
  );
  const [selection, setSelection] = useState<Selection>(undefined);
  const [isUnsaved, setIsUnsaved] = useState(false);
  const preview = usePreview(sound);

  useEffect(() => {
    toolWindow.setUnsavedWork(isUnsaved);
  }, [toolWindow, isUnsaved]);

  const change = (next: Grid, nextSelection: Selection = selection) => {
    preview.stop();
    setGrid(next);
    setSelection(nextSelection);
    setIsUnsaved(true);
  };
  const toggle = (column: number, row: number) => {
    const next = toggleCell(grid, column, row);
    playIfMarked(sound, next, column, row);
    change(next);
  };
  const save = () => {
    saveGrid(api, grid, openedFrom);
    setIsUnsaved(false);
  };
  const exportPage = () => {
    exportGrid(api, grid);
  };
  return { grid, selection, setSelection, preview, change, toggle, save, exportPage };
}
