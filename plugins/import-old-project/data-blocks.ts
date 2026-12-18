import { isList } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import { placeholder, slotValue } from './convert-blocks';
import { addBlock, docksOf, findBlock, ourId } from './conversion';
import type { Conversion, Made, SpecialRule } from './conversion';
import type { OldBlock } from './old-block';

// The old turtle keys, as the old key block and typed keys name them, and the turtle's key for each.
const TURTLE_KEYS: ReadonlyMap<string, string> = new Map([
  ['x', 'x'],
  ['y', 'y'],
  ['heading', 'heading'],
  ['color', 'color'],
  ['shade', 'shade'],
  ['grey', 'grey'],
  ['pen size', 'pen-size'],
  ['font', 'font'],
  ['notes played', 'notes-played'],
  ['note value', 'note-value'],
  ['pitch number', 'pitch-number'],
]);
const READ_ONLY_TURTLE_KEYS: ReadonlySet<string> = new Set([
  'notes-played',
  'note-value',
  'pitch-number',
]);

// The turtle's key when the old key slot holds one of the turtle keys as fixed words.
function turtleKeyAt(conversion: Conversion, dock: number | null): string | undefined {
  const block = findBlock(conversion, dock);
  if (block?.name !== 'turtlekey' && block?.name !== 'text') return undefined;
  return typeof block.value === 'string' ? TURTLE_KEYS.get(block.value) : undefined;
}

// The old own-dictionary blocks use the dictionary named after this turtle.
function ownDictionary(conversion: Conversion, block: OldBlock): PlainValue {
  addBlock(conversion, ourId(block, 'n'), { name: 'ensemble.name' });
  return { block: ourId(block, 'n') };
}

function setOwnValue(conversion: Conversion, block: OldBlock): Made {
  const [keyDock = null, valueDock = null, nextDock = null] = docksOf(block);
  const turtleKey = turtleKeyAt(conversion, keyDock);
  if (turtleKey !== undefined && !READ_ONLY_TURTLE_KEYS.has(turtleKey)) {
    const value = slotValue(conversion, valueDock, '') ?? 0;
    addBlock(conversion, ourId(block), {
      name: 'turtle.set-value',
      slots: { key: turtleKey, value },
    });
    return { id: ourId(block), nextDock };
  }
  addBlock(conversion, ourId(block), {
    name: 'data.set',
    slots: {
      name: ownDictionary(conversion, block),
      key: slotValue(conversion, keyDock, '') ?? 'key',
      value: slotValue(conversion, valueDock, '') ?? 0,
    },
  });
  return { id: ourId(block), nextDock };
}

function getOwnValue(conversion: Conversion, block: OldBlock): Made {
  const [keyDock = null] = docksOf(block);
  const turtleKey = turtleKeyAt(conversion, keyDock);
  if (turtleKey !== undefined) {
    addBlock(conversion, ourId(block), { name: 'turtle.get-value', slots: { key: turtleKey } });
    return { id: ourId(block), nextDock: null };
  }
  addBlock(conversion, ourId(block), {
    name: 'data.get',
    slots: {
      name: ownDictionary(conversion, block),
      key: slotValue(conversion, keyDock, '') ?? 'key',
    },
  });
  return { id: ourId(block), nextDock: null };
}

// The old open-file block keeps the file's name and text in the project: [name, text].
function fileTextOf(file: OldBlock | undefined): string | undefined {
  if (file?.name !== 'loadFile' || !isList(file.value)) return undefined;
  const text = file.value[1];
  return typeof text === 'string' ? text : undefined;
}

// The heap text the old file kept goes into set heap, which acts the same as loading that file.
function loadHeap(conversion: Conversion, block: OldBlock): Made {
  const [fileDock = null, nextDock = null] = docksOf(block);
  const text = fileTextOf(findBlock(conversion, fileDock));
  if (text === undefined) return placeholder(conversion, block, true);
  addBlock(conversion, ourId(block), { name: 'data.set-heap', slots: { heap: text } });
  return { id: ourId(block), nextDock };
}

// The dictionary text the old file kept goes into set dictionary, which acts the same as loading that file.
function loadDictionary(conversion: Conversion, block: OldBlock): Made {
  const [nameDock = null, fileDock = null, nextDock = null] = docksOf(block);
  const text = fileTextOf(findBlock(conversion, fileDock));
  if (text === undefined) return placeholder(conversion, block, true);
  const name = slotValue(conversion, nameDock, '') ?? 'My Dictionary';
  addBlock(conversion, ourId(block), {
    name: 'data.set-dictionary',
    slots: { name, dictionary: text },
  });
  return { id: ourId(block), nextDock };
}

// The old app heap blocks took a heap name and a web address. Ours use this thread's own heap, so the name is left out.
function webHeap(ourName: string): SpecialRule {
  return (conversion, block) => {
    const [, addressDock = null, nextDock = null] = docksOf(block);
    const address = slotValue(conversion, addressDock, `${ourName} address`);
    addBlock(conversion, ourId(block), {
      name: ourName,
      slots: address === undefined ? {} : { address },
    });
    return { id: ourId(block), nextDock };
  };
}

/** The heap and dictionary blocks that need more than a plain rule, by old block name. */
export const DATA_SPECIALS: Readonly<Record<string, SpecialRule>> = {
  setDict2: setOwnValue,
  getDict2: getOwnValue,
  loadHeap,
  loadDict: loadDictionary,
  loadHeapFromApp: webHeap('data.load-heap-from-web'),
  saveHeapToApp: webHeap('data.save-heap-to-web'),
};
