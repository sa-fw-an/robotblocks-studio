import { useState } from 'react';
import { downloadFile } from '@rbs/plugin-api';
import type { BlockId, PluginApi, ToolWindow } from '@rbs/plugin-api';
import type { MusicPitchesService, MusicTempoService } from '../../music/services';
import type { SoundService } from '../../sound/services';
import { gridAsHtml } from '../export-grid';
import { toggleCell } from '../grid';
import type { Grid } from '../grid';
import { playRow, secondsOf } from '../playback';
import type { Voice } from '../playback';
import { readSetup } from '../read-setup';
import { makeSaveStep, placeBeside } from '../write-blocks';
import type { Selection } from './grid-columns';
import { usePreview } from './use-preview';

// Drums are an optional need: the drums plugin is on when its sounds are in the sound service (11 §6.1).
function listDrums(sound: SoundService): string[] {
  const prefix = 'drums.';
  return sound
    .listInstruments()
    .filter((name) => name.startsWith(prefix))
    .map((name) => name.slice(prefix.length));
}

type Sounds = { voice: Voice; tempo: MusicTempoService };

// Marking a cell plays its sound, as in v3.
function playIfMarked(sounds: Sounds, grid: Grid, column: number, row: number): void {
  const found = grid.rows[row];
  const marked = grid.columns[column];
  if (found === undefined || marked === undefined || !marked.marked.includes(row)) return;
  playRow(sounds.voice, found, secondsOf(marked.value, sounds.tempo.projectTempo()));
}

// One click is one edit step, so one undo takes the whole phrase back (05 §4.3).
function saveGrid(api: PluginApi, grid: Grid, openedFrom: BlockId | undefined): void {
  const project = api.program.read();
  const actionWord = api.text.find('tool.actionName');
  api.program.apply(makeSaveStep(project, grid, actionWord, placeBeside(project, openedFrom)));
  api.announce('tool.saved');
}

function exportGrid(api: PluginApi, grid: Grid): void {
  const words = (key: string) => api.text.find(`tool.${key}`);
  const page = gridAsHtml(grid, api.text.find('title'), words);
  downloadFile(`${api.text.find('tool.fileName')}.html`, page, 'text/html');
}

/** The Phrase Maker's state and actions: the grid, the picked row or column, the preview, saving and export. */
export function usePhraseGrid(api: PluginApi, toolWindow: ToolWindow) {
  const sound = api.services.get<SoundService>('sound');
  const tempo = api.services.get<MusicTempoService>('music.tempo');
  const voice = { sound, pitches: api.services.get<MusicPitchesService>('music.pitches') };
  const { openedFrom } = toolWindow;
  // The turtle is an optional need too: its drawing rows come only when its service is there.
  const optional = {
    drums: listDrums(sound),
    hasTurtle: api.services.find('turtle') !== undefined,
  };
  const [grid, setGrid] = useState(() =>
    readSetup(api.program.read(), openedFrom, {
      hasDrums: optional.drums.length > 0,
      hasTurtle: optional.hasTurtle,
    }),
  );
  const [selection, setSelection] = useState<Selection>(undefined);
  const preview = usePreview(voice, tempo);

  // Told from the click itself, not an effect: the App hands over a new toolWindow each time it draws.
  const change = (next: Grid, nextSelection: Selection = selection) => {
    preview.stop();
    setGrid(next);
    setSelection(nextSelection);
    toolWindow.setUnsavedWork(true);
  };
  const toggle = (column: number, row: number) => {
    const next = toggleCell(grid, column, row);
    playIfMarked({ voice, tempo }, next, column, row);
    change(next);
  };
  const save = () => {
    saveGrid(api, grid, openedFrom);
    toolWindow.setUnsavedWork(false);
  };
  const exportPage = () => {
    exportGrid(api, grid);
  };
  return { grid, optional, selection, setSelection, preview, change, toggle, save, exportPage };
}
