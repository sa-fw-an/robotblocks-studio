import { fractionToText, newStacksStep } from '@rbs/plugin-api';
import type { BlockId, EditStep, NewBlock, Project, ProjectBlock } from '@rbs/plugin-api';
import { drawingBlockName } from './drawing-rows';
import type { MusicKeyService, MusicPitchesService } from '../music/services';
import type { Grid, GridColumn, GridRow } from './grid';

/** The start of this tool's new block ids, like `pm1`. Numbered ids keep the golden file the same each time. */
export const ID_START = 'pm';

/** The block that makes this row: a pitch, hertz, drum or turtle block. */
export function rowBlock(row: GridRow): Pick<ProjectBlock, 'name' | 'slots'> {
  if (row.kind === 'pitch') return { name: 'music.pitch', slots: { pitch: row.pitch } };
  if (row.kind === 'hertz') return { name: 'music.hertz', slots: { hz: row.hertz } };
  if (row.kind === 'drum') return { name: 'drums.play-drum', slots: { drum: row.drum } };
  return { name: drawingBlockName(row.command), slots: { ...row.values } };
}

// A column without words prints as "...", so every note shows something.
const NO_LYRIC = '...';

// Each column writes one note: its pitches, drums and drawings inside, or a rest when nothing is marked,
// then a print block with the words when there are lyrics.
function noteBlock(grid: Grid, column: GridColumn): NewBlock {
  const marked = column.marked.flatMap((index) => grid.rows[index] ?? []);
  const inner: NewBlock[] = marked.length > 0 ? marked.map(rowBlock) : [{ name: 'music.rest' }];
  if (grid.hasLyrics) {
    inner.push({ name: 'logic.print', slots: { value: column.lyric || NO_LYRIC } });
  }
  const value = fractionToText(column.value);
  return { name: 'music.note', slots: { value }, inside: { do: inner } };
}

/** The grid with each pitch row in letters spelled for the project's key, at the pitch the tool previews, so the saved blocks play as heard with movable do on or off. */
export function spellPitchRows(
  grid: Grid,
  pitches: MusicPitchesService,
  key: MusicKeyService,
): Grid {
  const rows = grid.rows.map((row): GridRow => {
    if (row.kind !== 'pitch') return row;
    const semitones = pitches.semitonesOf(row.pitch);
    return semitones === undefined ? row : { ...row, pitch: key.spellInProjectKey(semitones) };
  });
  return { ...grid, rows };
}

// The notes go inside the instrument the tool block names, so they play as the tool played them.
function actionBlocks(grid: Grid, instrument: string | undefined): NewBlock[] {
  const notes = grid.columns.map((column) => noteBlock(grid, column));
  if (instrument === undefined) return notes;
  return [{ name: 'music.set-instrument', slots: { instrument }, inside: { do: notes } }];
}

/** The tool block the window opened from, and the instrument it names, if any. */
type SavedFrom = { toolBlock?: BlockId | undefined; instrument?: string | undefined };

/** The one edit step "save as action" applies: an action holding one note per column, beside the tool block. One step, so one undo takes it back. */
export function makeSaveStep(
  project: Project,
  grid: Grid,
  actionWord: string,
  { toolBlock, instrument }: SavedFrom,
): EditStep {
  const action: NewBlock = {
    name: 'logic.action',
    slots: { name: actionWord },
    uniqueSlot: 'name',
    inside: { do: actionBlocks(grid, instrument) },
  };
  return newStacksStep(project, {
    label: 'phrase-maker.steps.save',
    idStart: ID_START,
    stacks: [[action]],
    beside: toolBlock,
  });
}
