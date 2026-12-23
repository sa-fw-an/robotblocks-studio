import { useCallback, useState, useSyncExternalStore } from 'react';
import { downloadFile } from '@rbs/plugin-api';
import type { BlockId, CellPlace, EditStep, PluginApi, ToolWindow } from '@rbs/plugin-api';
import type { MusicKeyService, MusicPitchesService, MusicTempoService } from '../../music/services';
import type { SoundService } from '../../sound/services';
import { gridAsHtml } from '../export-grid';
import { toggleCell } from '../grid';
import type { Grid } from '../grid';
import { isMarked } from '../paint-cells';
import { spelledPitchWords } from '../pitches';
import type { PitchWords } from '../pitches';
import { playRow, secondsOf } from '../playback';
import type { Voice } from '../playback';
import { readInstrument, readSetup } from '../read-setup';
import type { OptionalPlugins } from '../read-setup';
import { gridToSave, readOwnRows, restoreGrid } from '../saved-grid';
import { makeSaveStep, spellPitchRows } from '../write-blocks';
import { makeRowsStep } from '../write-rows';
import type { RowsEdit } from '../write-rows';
import type { Selection } from './grid-columns';
import { usePreview } from './use-preview';
import { useToolBlock } from './use-tool-block';

// Drums are an optional need: the drums plugin is on when its sounds are in the sound service.
function listDrums(sound: SoundService): string[] {
  const prefix = 'drums.';
  return sound
    .listInstruments()
    .filter((name) => name.startsWith(prefix))
    .map((name) => name.slice(prefix.length));
}

// The turtle is an optional need too: its drawing rows come only when its service is there.
function findOptional(api: PluginApi, sound: SoundService) {
  const drums = listDrums(sound);
  return {
    drums,
    hasDrums: drums.length > 0,
    hasTurtle: api.services.find('turtle') !== undefined,
  };
}

// Without a set-instrument in the tool block's mouth, the preview plays music's default instrument.
const DEFAULT_INSTRUMENT = 'sound.electronic-synth';

function previewInstrument(api: PluginApi, openedFrom: BlockId | undefined): string {
  return readInstrument(api.program.read(), openedFrom) ?? DEFAULT_INSTRUMENT;
}

type Sounds = { voice: Voice; tempo: MusicTempoService };

// Marking a cell plays its sound.
function playIfMarked(sounds: Sounds, grid: Grid, place: CellPlace): void {
  const found = grid.rows[place.row];
  const column = grid.columns[place.column];
  if (found === undefined || column === undefined || !isMarked(grid, place)) return;
  playRow(sounds.voice, found, secondsOf(column.value, sounds.tempo.projectTempo()));
}

// One click is one edit step, so one undo takes the whole phrase back. The action can
// play anywhere, so its pitches are spelled for the project's key setting.
function saveGrid(api: PluginApi, grid: Grid, openedFrom: BlockId | undefined): void {
  const project = api.program.read();
  const pitches = api.services.get<MusicPitchesService>('music.pitches');
  const spelled = spellPitchRows(grid, pitches, api.services.get<MusicKeyService>('music.key'));
  const actionWord = api.text.find('tool.actionName');
  api.program.apply(makeSaveStep(project, spelled, actionWord, openedFrom));
}

// Adding, changing, removing or sorting rows also changes the tool block's mouth.
// The tool block may have been deleted while the window was open; then the rows stay in the tool.
function rowsStep(api: PluginApi, grid: Grid, edit: RowsEdit): EditStep | undefined {
  const project = api.program.read();
  if (project.blocks[edit.toolBlock] === undefined) return undefined;
  const label = `phrase-maker.steps.${edit.label}`;
  return makeRowsStep(project, grid.rows, { ...edit, label });
}

function exportGrid(api: PluginApi, grid: Grid, pitchWords: PitchWords): void {
  const words = (key: string) => api.text.find(`tool.${key}`);
  const page = gridAsHtml(grid, api.text.find('title'), words, pitchWords);
  downloadFile(`${api.text.find('tool.fileName')}.html`, page, 'text/html');
}

type GridSetup = { api: PluginApi; toolWindow: ToolWindow; optional: OptionalPlugins };

// The window keeps the grid shown for its tool block, so closing and opening it again, or reloading the page, brings it back.
function useKeptGrid({ api, toolWindow, optional }: GridSetup) {
  const [setup] = useState(() => readSetup(api.program.read(), toolWindow.openedFrom, optional));
  const { openedFrom, savedWork } = toolWindow;
  // The tool block can be deleted while the window is open.
  const hasToolBlock = () =>
    openedFrom !== undefined && api.program.read().blocks[openedFrom] !== undefined;
  const [grid, setGrid] = useState(() => {
    const ownRows = hasToolBlock() ? undefined : readOwnRows(savedWork, optional);
    return restoreGrid(savedWork, setup, ownRows);
  });
  // With a step that writes the rows into blocks, one undo takes back both.
  const keepGrid = (next: Grid, step?: EditStep) => {
    setGrid(next);
    toolWindow.saveWork(gridToSave(next, setup, hasToolBlock()), step);
  };
  return { grid, setGrid, keepGrid };
}

// The grid and the picked row or column. `change` changes them in the tool; `changeRows` also writes the rows.
function useGridState({ api, toolWindow, optional }: GridSetup, stopPreview: () => void) {
  const { openedFrom } = toolWindow;
  const { grid, setGrid, keepGrid } = useKeptGrid({ api, toolWindow, optional });
  const [selection, setSelection] = useState<Selection>(undefined);
  // The picked row may be gone after an undo, so nothing stays picked.
  const takeRows = useCallback((replace: (grid: Grid) => Grid) => {
    setGrid(replace);
    setSelection(undefined);
  }, []);
  const toolBlock = useToolBlock({
    api,
    openedFrom,
    plugins: optional,
    firstRows: grid.rows,
    takeRows,
  });
  const change = (next: Grid, nextSelection: Selection = selection, step?: EditStep) => {
    stopPreview();
    if (next !== grid) keepGrid(next, step);
    setSelection(nextSelection);
  };
  const changeRows = (next: Grid, label: string, nextSelection: Selection = selection) => {
    if (openedFrom === undefined) {
      change(next, nextSelection);
      return;
    }
    toolBlock.noteWritten(next.rows);
    const step = rowsStep(api, next, { toolBlock: openedFrom, plugins: optional, label });
    change(next, nextSelection, step);
  };
  return { grid, selection, setSelection, change, changeRows, isLinked: toolBlock.isLinked };
}

/** The Phrase Maker's state and actions: the grid, the picked row or column, the preview, saving and export. */
export function usePhraseGrid(api: PluginApi, toolWindow: ToolWindow) {
  const sound = api.services.get<SoundService>('sound');
  const tempo = api.services.get<MusicTempoService>('music.tempo');
  const [instrument] = useState(() => previewInstrument(api, toolWindow.openedFrom));
  const voice = {
    sound,
    pitches: api.services.get<MusicPitchesService>('music.pitches'),
    instrument,
  };
  const optional = findOptional(api, sound);
  const preview = usePreview(voice, tempo);
  const music = { pitches: voice.pitches, key: api.services.get<MusicKeyService>('music.key') };
  // The pitch rows are named again as soon as the project's key changes.
  useSyncExternalStore(music.key.listenToKeyChanges, music.key.spellingNow);
  const pitchWords = spelledPitchWords(music.pitches, music.key);
  const state = useGridState({ api, toolWindow, optional }, preview.stop);
  const { grid, change } = state;
  const hear = (shown: Grid, place: CellPlace) => {
    playIfMarked({ voice, tempo }, shown, place);
  };
  const toggle = (column: number, row: number) => {
    const next = toggleCell(grid, column, row);
    hear(next, { row, column });
    change(next);
  };
  // The status line says the action is made until the grid changes.
  const [madeFrom, setMadeFrom] = useState<Grid | undefined>(undefined);
  const save = () => {
    saveGrid(api, grid, toolWindow.openedFrom);
    setMadeFrom(grid);
  };
  const exportPage = () => {
    exportGrid(api, grid, pitchWords);
  };
  const isMade = madeFrom === grid;
  return { ...state, optional, preview, music, pitchWords, hear, toggle, save, isMade, exportPage };
}
