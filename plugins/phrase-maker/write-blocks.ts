import { fractionToText } from '@rbs/plugin-api';
import type { BlockId, Change, EditStep, Position, Project, ProjectBlock } from '@rbs/plugin-api';
import { drawingBlockName } from './drawing-rows';
import type { MusicKeyService, MusicPitchesService } from '../music/services';
import type { Grid, GridColumn, GridRow } from './grid';

// Ids only need to be new inside this project (05 §3.1). Numbered ids keep the golden file the same each time.
const ID_START = 'pm';
// In workspace units: far enough right that the new action doesn't cover the tool block.
const GAP_BESIDE = 360;
const FIRST_PLACE = { x: 40, y: 40 };

type NewBlock = { id: BlockId; block: ProjectBlock };

/** Gives a new block id each time it is called, one the project doesn't use yet. */
export function makeIdMaker(project: Project): () => BlockId {
  let number = 0;
  return () => {
    number += 1;
    while (project.blocks[`${ID_START}${number}`] !== undefined) number += 1;
    return `${ID_START}${number}`;
  };
}

// Hangs each block under the one before it.
function linkInOrder(blocks: NewBlock[]): void {
  blocks.forEach((entry, index) => {
    const after = blocks[index + 1];
    if (after !== undefined) entry.block.next = after.id;
  });
}

function withMouth(block: ProjectBlock, first: NewBlock | undefined): ProjectBlock {
  return first === undefined ? block : { ...block, inside: { do: first.id } };
}

/** The block that makes this row: a pitch, hertz, drum or turtle block. */
export function rowBlock(row: GridRow): ProjectBlock {
  if (row.kind === 'pitch') return { name: 'music.pitch', slots: { pitch: row.pitch } };
  if (row.kind === 'hertz') return { name: 'music.hertz', slots: { hz: row.hertz } };
  if (row.kind === 'drum') return { name: 'drums.play-drum', slots: { drum: row.drum } };
  return { name: drawingBlockName(row.command), slots: { ...row.values } };
}

// A column without words prints as "...", so every note shows something.
const NO_LYRIC = '...';

// Each column writes one note: its pitches, drums and drawings inside, or a rest when nothing is marked,
// then a print block with the words when there are lyrics.
function noteBlocks(grid: Grid, column: GridColumn, nextId: () => BlockId): NewBlock[] {
  const marked = column.marked.flatMap((index) => grid.rows[index] ?? []);
  const inner = marked.length > 0 ? marked.map(rowBlock) : [{ name: 'music.rest' }];
  if (grid.hasLyrics) {
    inner.push({ name: 'logic.print', slots: { value: column.lyric || NO_LYRIC } });
  }
  const noteId = nextId();
  const innerBlocks = inner.map((block) => ({ id: nextId(), block }));
  linkInOrder(innerBlocks);
  const note = { name: 'music.note', slots: { value: fractionToText(column.value) } };
  return [{ id: noteId, block: withMouth(note, innerBlocks[0]) }, ...innerBlocks];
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

// It is named "action", or "action1", "action2"… when that name is taken, so each call finds one action.
function freeActionName(project: Project, word: string): string {
  const taken = new Set(
    Object.values(project.blocks)
      .filter((block) => block.name === 'logic.action')
      .map((block) => block.slots?.name)
      .map((name) => (typeof name === 'string' ? name.toLowerCase() : '')),
  );
  let name = word;
  for (let number = 1; taken.has(name.toLowerCase()); number++) name = `${word}${number}`;
  return name;
}

/** Where the saved action goes: to the right of the tool block's stack, or near the corner without one. */
export function placeBeside(project: Project, toolBlock: BlockId | undefined): Position {
  const stack = project.stacks.find((candidate) => candidate.top === toolBlock);
  if (stack === undefined) return FIRST_PLACE;
  return { x: stack.x + GAP_BESIDE, y: stack.y };
}

/** The one edit step "save as action" applies: an action holding one note per column. One step, so one undo takes it back (05 §4.3). */
export function makeSaveStep(
  project: Project,
  grid: Grid,
  actionWord: string,
  at: Position,
): EditStep {
  const nextId = makeIdMaker(project);
  const actionId = nextId();
  const columns = grid.columns.map((column) => noteBlocks(grid, column, nextId));
  const notes = columns.flatMap((blocks) => blocks.slice(0, 1));
  linkInOrder(notes);
  const action = { name: 'logic.action', slots: { name: freeActionName(project, actionWord) } };
  const added = [{ id: actionId, block: withMouth(action, notes[0]) }, ...columns.flat()];
  const changes: Change[] = added.map(({ id, block }) => ({ kind: 'addBlock', id, block }));
  changes.push({ kind: 'addStack', index: project.stacks.length, stack: { top: actionId, ...at } });
  return { label: 'phrase-maker.steps.save', source: 'tool', changes, focus: [actionId] };
}
