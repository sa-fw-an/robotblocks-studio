import { fractionFromNumber, listChain, makeFraction, readFraction } from '@rbs/plugin-api';
import type { BlockId, Fraction, Project, ProjectBlock, ProjectSlotValue } from '@rbs/plugin-api';
import type { Ruler, RulerCell } from './rulers';

// An empty Rhythm Maker block starts with a snare drum ruler and a kick drum ruler, each one whole note long.
const DEFAULT_DRUMS = ['drums.snare', 'drums.kick'];
const WHOLE_NOTE = makeFraction(1, 1);
// A repeat inside a repeat could make a million pieces and freeze the page, so a ruler gets at most this many.
const MOST_REPEATED_PIECES = 256;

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
  const count = Math.min(pieceCount(block, 'count'), MOST_REPEATED_PIECES);
  return Array.from({ length: count }, () => ({ value, isRest: false }));
}

// Each rhythm block in a set-drum's mouth adds its count of pieces. A repeat adds its mouth's pieces `times` times.
function readCells(project: Project, first: BlockId | undefined): RulerCell[] {
  const cells: RulerCell[] = [];
  for (const id of listChain(project, first)) {
    const block = project.blocks[id];
    if (block?.name === 'music.rhythm') cells.push(...rhythmCells(block));
    if (block?.name !== 'logic.repeat') continue;
    const inside = readCells(project, block.inside?.do);
    const times = pieceCount(block, 'times');
    for (let pass = 0; pass < times && cells.length < MOST_REPEATED_PIECES; pass++) {
      cells.push(...inside);
    }
  }
  return cells.slice(0, MOST_REPEATED_PIECES);
}

function wholeRuler(sound: string): Ruler {
  return { sound, cells: [{ value: WHOLE_NOTE, isRest: false }] };
}

// A set-drum plays its drum, and a set-instrument its instrument. A plugged slot is skipped.
function soundOf(block: ProjectBlock | undefined): string | undefined {
  const { drum, instrument } = block?.slots ?? {};
  if (block?.name === 'drums.set-drum' && typeof drum === 'string') return `drums.${drum}`;
  if (block?.name === 'music.set-instrument' && typeof instrument === 'string') return instrument;
  return undefined;
}

function readRuler(project: Project, block: ProjectBlock | undefined): Ruler | undefined {
  const sound = soundOf(block);
  if (sound === undefined) return undefined;
  const cells = readCells(project, block?.inside?.do);
  return cells.length > 0 ? { sound, cells } : wholeRuler(sound);
}

/** Builds the rulers from the set-drum and set-instrument blocks in the tool block's mouth: one ruler each, split by their rhythm blocks. */
export function readRulers(project: Project, toolBlock: BlockId | undefined): Ruler[] {
  const top = toolBlock === undefined ? undefined : project.blocks[toolBlock];
  const rulers: Ruler[] = [];
  for (const id of listChain(project, top?.inside?.do)) {
    const ruler = readRuler(project, project.blocks[id]);
    if (ruler !== undefined) rulers.push(ruler);
  }
  return rulers.length > 0 ? rulers : DEFAULT_DRUMS.map(wholeRuler);
}
