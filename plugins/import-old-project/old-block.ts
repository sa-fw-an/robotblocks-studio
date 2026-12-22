import { isList, isPlainObject } from '@rbs/plugin-api';
import type { PlainObject, PlainValue } from '@rbs/plugin-api';
import { readCustomChord } from './custom-chord';
import type { ChordStep } from './custom-chord';

/** One block of an old project: `[id, name or [name, { value }], x, y, connections]`. */
export type OldBlock = {
  id: number;
  name: string;
  // The block's own value, like a number block's number or a named box's name.
  value: PlainValue | undefined;
  // The old app writes `["action", { "collapsed": true }]` for a stack folded to its top block.
  isCollapsed: boolean;
  // The old app writes `"muted": true` on a start block whose turtle is muted.
  isMuted: boolean;
  // The old app writes `"name": "piano"` on a start block whose turtle has a name.
  startName: string | undefined;
  // The old app writes `"xcor"`, `"ycor"` and `"heading"` on a start block: where its turtle was when saved.
  startPlace: { x: number; y: number; heading: number } | undefined;
  // The old app writes `"customChord"` on a chord name block that names the custom chord.
  customChord: ChordStep[];
  x: number;
  y: number;
  // The block above or around it first, then its docks in the old app's order.
  connections: (number | null)[];
};

type NameAndValue = Pick<
  OldBlock,
  'name' | 'value' | 'isCollapsed' | 'isMuted' | 'startName' | 'startPlace' | 'customChord'
>;

function isConnections(value: PlainValue | undefined): value is (number | null)[] {
  return isList(value) && value.every((item) => item === null || typeof item === 'number');
}

// Old files written before turtles were saved have no place; a missing heading faces up.
function readStartPlace(extra: PlainObject): OldBlock['startPlace'] {
  const { xcor, ycor, heading } = extra;
  if (typeof xcor !== 'number' || typeof ycor !== 'number') return undefined;
  return { x: xcor, y: ycor, heading: typeof heading === 'number' ? heading : 0 };
}

function readNameAndValue(entry: PlainValue | undefined): NameAndValue | undefined {
  const plain = {
    value: undefined,
    isCollapsed: false,
    isMuted: false,
    startName: undefined,
    startPlace: undefined,
    customChord: [],
  };
  if (typeof entry === 'string') return { ...plain, name: entry };
  if (!isList(entry) || typeof entry[0] !== 'string') return undefined;
  // Newer files write `["number", { "value": 4 }]`; the oldest write `["number", 4]`.
  const extra = entry[1];
  if (!isPlainObject(extra)) return { ...plain, name: entry[0], value: extra };
  return {
    name: entry[0],
    value: extra.value,
    isCollapsed: extra.collapsed === true,
    isMuted: extra.muted === true,
    startName: typeof extra.name === 'string' ? extra.name : undefined,
    startPlace: readStartPlace(extra),
    customChord: readCustomChord(extra.customChord),
  };
}

function readPlace(value: PlainValue | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

// Entries that aren't blocks are left out: some files also hold a recording of the turtle's
// moves, like `[401, 4, [0, "penup"]]`.
function readEntry(entry: PlainValue): OldBlock | undefined {
  if (!isList(entry)) return undefined;
  const [id, nameEntry, x, y, connections] = entry;
  const nameAndValue = readNameAndValue(nameEntry);
  if (typeof id !== 'number' || nameAndValue === undefined || !isConnections(connections)) {
    return undefined;
  }
  return { id, ...nameAndValue, x: readPlace(x), y: readPlace(y), connections };
}

/** The blocks in an old project's JSON, each entry checked. Undefined when it isn't a list. */
export function readOldBlocks(json: PlainValue): OldBlock[] | undefined {
  if (!isList(json)) return undefined;
  return json.flatMap((entry) => readEntry(entry) ?? []);
}
