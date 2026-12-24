import {
  addFractions,
  divideFractions,
  fractionFromNumber,
  isPlainObject,
  listChain,
  makeFraction,
  multiplyFractions,
  readFraction,
} from '@rbs/plugin-api';
import type { BlockId, Fraction, Project, ProjectBlock, ProjectSlotValue } from '@rbs/plugin-api';
import { drawingOfBlock, startingValues } from './drawing-rows';
import type { DrawingValues } from './drawing-rows';
import type { Grid, GridColumn, GridRow } from './grid';

/** Which of the Phrase Maker's optional needs are on: drums give drum rows, the turtle gives drawing rows. */
export type OptionalPlugins = { hasDrums: boolean; hasTurtle: boolean };

// An empty Phrase Maker block starts with ti, la, sol, mi and re 4, a snare drum, six 1/4 notes and a 1/2 note.
const DEFAULT_PITCHES = ['ti', 'la', 'sol', 'mi', 're'];
const DEFAULT_OCTAVE = 4;
const DEFAULT_DRUM = 'snare';
const DEFAULT_RHYTHMS = [
  { count: 6, value: makeFraction(1, 4) },
  { count: 1, value: makeFraction(1, 2) },
];

/** What the blocks in the tool block's mouth set up: the rows, the note value of each column, and whether there are lyrics. */
type Setup = { rows: GridRow[]; values: Fraction[]; hasLyrics: boolean };

// A slot holds plain data or a plugged block. Plugged blocks are skipped: working them out needs a run.
function readNoteValue(slot: ProjectSlotValue | undefined): Fraction | undefined {
  const value = typeof slot === 'number' ? fractionFromNumber(slot) : undefined;
  const fraction = typeof slot === 'string' ? readFraction(slot) : value;
  return fraction !== undefined && fraction.top > 0 ? fraction : undefined;
}

function readCount(slot: ProjectSlotValue | undefined): number {
  return typeof slot === 'number' && Number.isInteger(slot) && slot > 0 ? slot : 0;
}

// A pitch slot saves `{ name, octave }`; anything else, like a plugged block, is skipped.
function readPitch(slot: ProjectSlotValue | undefined): GridRow | undefined {
  if (!isPlainObject(slot) || !('name' in slot) || !('octave' in slot)) return undefined;
  const { name, octave } = slot;
  if (typeof name !== 'string' || typeof octave !== 'number') return undefined;
  return { kind: 'pitch', pitch: { name, octave } };
}

// A drawing row needs a plain number in every slot of its turtle block.
function readDrawing(block: ProjectBlock): GridRow | undefined {
  const command = drawingOfBlock(block.name);
  if (command === undefined) return undefined;
  const values: DrawingValues = {};
  for (const slot of Object.keys(startingValues(command) ?? {})) {
    const value = block.slots?.[slot];
    if (typeof value !== 'number') return undefined;
    values[slot] = value;
  }
  return { kind: 'drawing', command, values };
}

/** The row a block in the tool block's mouth makes, or undefined when it makes none, like a rhythm or a plugged pitch. */
export function readRow(block: ProjectBlock, plugins: OptionalPlugins): GridRow | undefined {
  const { pitch, hz, drum } = block.slots ?? {};
  if (block.name === 'music.pitch') return readPitch(pitch);
  if (block.name === 'music.hertz' && typeof hz === 'number') return { kind: 'hertz', hertz: hz };
  if (block.name === 'drums.play-drum' && plugins.hasDrums && typeof drum === 'string') {
    return { kind: 'drum', drum };
  }
  return plugins.hasTurtle ? readDrawing(block) : undefined;
}

// A huge count from a file would freeze the page, so one block gives at most this many notes.
const MOST_COUNTED_VALUES = 1000;

function repeatValue(count: number, value: Fraction | undefined): Fraction[] {
  if (value === undefined) return [];
  return Array.from({ length: Math.min(count, MOST_COUNTED_VALUES) }, () => value);
}

// A tuplet fits the notes inside into its own value, each keeping its share, as the music plugin plays it.
function fitIntoValue(values: Fraction[], total: Fraction | undefined): Fraction[] {
  if (total === undefined || values.length === 0) return [];
  const inside = values.reduce(addFractions);
  return values.map((value) => multiplyFractions(value, divideFractions(total, inside)));
}

function readValues(project: Project, block: ProjectBlock): Fraction[] {
  const slots = block.slots ?? {};
  const value = readNoteValue(slots.value);
  if (block.name === 'music.rhythm') return repeatValue(readCount(slots.count), value);
  if (block.name === 'music.simple-tuplet') {
    const count = readCount(slots.count);
    return fitIntoValue(repeatValue(count, makeFraction(1, 1)), value);
  }
  if (block.name === 'logic.repeat') return repeatValues(project, block);
  if (block.name === 'music.tuplet') {
    // Only the note values inside a tuplet count, so its rows are never read.
    const inside = readChain(project, block.inside?.do, { hasDrums: false, hasTurtle: false });
    return fitIntoValue(inside.values, value);
  }
  return [];
}

// A repeat inside a repeat could make a million notes and freeze the page, so a repeat gives at most this many.
const MOST_REPEATED_VALUES = 256;

// A repeat plays its mouth `times` times, so its note values come that many times. Rows are only
// read from the tool block's own mouth, where changing a row writes it back.
function repeatValues(project: Project, block: ProjectBlock): Fraction[] {
  const inside = readChain(project, block.inside?.do, { hasDrums: false, hasTurtle: false });
  const times = readCount(block.slots?.times);
  const values: Fraction[] = [];
  for (let pass = 0; pass < times && values.length < MOST_REPEATED_VALUES; pass++) {
    values.push(...inside.values);
  }
  return values.slice(0, MOST_REPEATED_VALUES);
}

function readChain(project: Project, first: BlockId | undefined, plugins: OptionalPlugins): Setup {
  const setup: Setup = { rows: [], values: [], hasLyrics: false };
  let id = first;
  while (id !== undefined) {
    const block = project.blocks[id];
    if (block === undefined) break;
    const row = readRow(block, plugins);
    if (row !== undefined) setup.rows.push(row);
    setup.values.push(...readValues(project, block));
    // A print block in the mouth turns the lyrics row on.
    if (block.name === 'logic.print') setup.hasLyrics = true;
    id = block.next;
  }
  return setup;
}

function defaultRows(hasDrums: boolean): GridRow[] {
  const rows: GridRow[] = DEFAULT_PITCHES.map((name) => ({
    kind: 'pitch',
    pitch: { name, octave: DEFAULT_OCTAVE },
  }));
  return hasDrums ? [...rows, { kind: 'drum', drum: DEFAULT_DRUM }] : rows;
}

function instrumentOf(block: ProjectBlock | undefined): string | undefined {
  const instrument = block?.slots?.instrument;
  const isSetInstrument = block?.name === 'music.set-instrument';
  return isSetInstrument && typeof instrument === 'string' ? instrument : undefined;
}

/** The instrument of the first `set-instrument` in the tool block's mouth, which the preview plays; undefined when there is none. */
export function readInstrument(
  project: Project,
  toolBlock: BlockId | undefined,
): string | undefined {
  const top = toolBlock === undefined ? undefined : project.blocks[toolBlock];
  for (const id of listChain(project, top?.inside?.do)) {
    const instrument = instrumentOf(project.blocks[id]);
    if (instrument !== undefined) return instrument;
  }
  return undefined;
}

/** Builds the empty grid from the blocks in the tool block's mouth; the defaults fill what they leave out. */
export function readSetup(
  project: Project,
  toolBlock: BlockId | undefined,
  plugins: OptionalPlugins,
): Grid {
  const top = toolBlock === undefined ? undefined : project.blocks[toolBlock];
  const setup = readChain(project, top?.inside?.do, plugins);
  const rows = setup.rows.length > 0 ? setup.rows : defaultRows(plugins.hasDrums);
  const values =
    setup.values.length > 0
      ? setup.values
      : DEFAULT_RHYTHMS.flatMap((rhythm) => repeatValue(rhythm.count, rhythm.value));
  const columns: GridColumn[] = values.map((value) => ({ value, marked: [] }));
  return { rows, columns, hasLyrics: setup.hasLyrics };
}
