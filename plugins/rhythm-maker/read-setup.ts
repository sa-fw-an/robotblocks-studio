import { fractionFromNumber, makeFraction, readFraction } from '@rbs/plugin-api';
import type { BlockId, Fraction, Project, ProjectBlock, ProjectSlotValue } from '@rbs/plugin-api';
import type { Ruler, RulerCell } from './rulers';

// v3's Rhythm Maker block starts with a snare drum ruler and a kick drum ruler, each one whole note long.
const DEFAULT_DRUMS = ['snare', 'kick'];
const WHOLE_NOTE = makeFraction(1, 1);

// A slot holds plain data or a plugged block. Plugged blocks are skipped: working them out needs a run (04 §11.4).
function readNoteValue(slot: ProjectSlotValue | undefined): Fraction | undefined {
  if (typeof slot === 'number') return slot > 0 ? fractionFromNumber(slot) : undefined;
  if (typeof slot !== 'string') return undefined;
  const fraction = readFraction(slot);
  return fraction !== undefined && fraction.top > 0 ? fraction : undefined;
}

// A rhythm block's count of pieces, or none when its count isn't a whole number above 0.
function pieceCount(block: ProjectBlock): number {
  const count = block.slots?.count;
  if (typeof count !== 'number' || !Number.isInteger(count)) return 0;
  return Math.max(count, 0);
}

// Each rhythm block in a set-drum's mouth adds its count of pieces, as v3's rhythm ruler reads them.
function readCells(project: Project, first: BlockId | undefined): RulerCell[] {
  const cells: RulerCell[] = [];
  for (let id = first; id !== undefined; id = project.blocks[id]?.next) {
    const block = project.blocks[id];
    if (block?.name !== 'music.rhythm') continue;
    const value = readNoteValue(block.slots?.value);
    if (value === undefined) continue;
    const count = pieceCount(block);
    for (let piece = 0; piece < count; piece++) cells.push({ value, isRest: false });
  }
  return cells;
}

function wholeRuler(drum: string): Ruler {
  return { drum, cells: [{ value: WHOLE_NOTE, isRest: false }] };
}

function readRuler(project: Project, block: ProjectBlock | undefined): Ruler | undefined {
  const drum = block?.slots?.drum;
  if (block?.name !== 'drums.set-drum' || typeof drum !== 'string') return undefined;
  const cells = readCells(project, block.inside?.do);
  return cells.length > 0 ? { drum, cells } : wholeRuler(drum);
}

/** Builds the rulers from the set-drum blocks in the tool block's mouth: one ruler each, split by their rhythm blocks. */
export function readRulers(project: Project, toolBlock: BlockId | undefined): Ruler[] {
  const top = toolBlock === undefined ? undefined : project.blocks[toolBlock];
  const rulers: Ruler[] = [];
  for (let id = top?.inside?.do; id !== undefined; id = project.blocks[id]?.next) {
    const ruler = readRuler(project, project.blocks[id]);
    if (ruler !== undefined) rulers.push(ruler);
  }
  return rulers.length > 0 ? rulers : DEFAULT_DRUMS.map(wholeRuler);
}
