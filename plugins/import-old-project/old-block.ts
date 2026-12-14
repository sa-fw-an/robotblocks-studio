import { isList, isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';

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
  x: number;
  y: number;
  // The block above or around it first, then its docks in the old app's order.
  connections: (number | null)[];
};

type NameAndValue = Pick<OldBlock, 'name' | 'value' | 'isCollapsed' | 'isMuted'>;

function isConnections(value: PlainValue | undefined): value is (number | null)[] {
  return isList(value) && value.every((item) => item === null || typeof item === 'number');
}

function readNameAndValue(entry: PlainValue | undefined): NameAndValue | undefined {
  const plain = { value: undefined, isCollapsed: false, isMuted: false };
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
