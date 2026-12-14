import { fractionFromNumber, makeFraction, readFraction } from '@rbs/plugin-api';
import type { BlockId, Fraction, Project, ProjectBlock, ProjectSlotValue } from '@rbs/plugin-api';
import type { Ruler, RulerCell } from './rulers';

// An empty Rhythm Maker block starts with a snare drum ruler and a kick drum ruler, each one whole note long.
const DEFAULT_DRUMS = ['snare', 'kick'];
const WHOLE_NOTE = makeFraction(1, 1);

// A slot holds plain data or a plugged block. Plugged blocks are skipped: working them out needs a run.
function readNoteValue(slot: ProjectSlotValue | undefined): Fraction | undefined {
  if (typeof slot === 'number') return slot > 0 ? fractionFromNumber(slot) : undefined;
  if (typeof slot !== 'string') return undefined;
  const fraction = readFraction(slot);
  return fraction !== undefined && fraction.top > 0 ? fraction : undefined;
}

// A rhythm block's count, or a repeat's times, or none when it isn't a plain whole number above 0.
function pieceCount(block: ProjectBlock, slot: 'count' | 'times'): number {
  const count = block.slots?.[slot];
  if (typeof count !== 'number' || !Number.isInteger(count)) return 0;
  return Math.max(count, 0);
}

function rhythmCells(block: ProjectBlock): RulerCell[] {
  const value = readNoteValue(block.slots?.value);
  if (value === undefined) return [];
  return Array.from({ length: pieceCount(block, 'count') }, () => ({ value, isRest: false }));
}

// Each rhythm block in a set-drum's mouth adds its count of pieces. A repeat adds its mouth's pieces `times` times.
function readCells(project: Project, first: BlockId | undefined): RulerCell[] {
  const cells: RulerCell[] = [];
  for (let id = first; id !== undefined; id = project.blocks[id]?.next) {
    const block = project.blocks[id];
    if (block?.name === 'music.rhythm') cells.push(...rhythmCells(block));
    if (block?.name !== 'logic.repeat') continue;
    const inside = readCells(project, block.inside?.do);
    for (let pass = 0; pass < pieceCount(block, 'times'); pass++) cells.push(...inside);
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
