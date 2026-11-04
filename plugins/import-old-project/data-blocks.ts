import { isList } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import { placeholder, slotValue } from './convert-blocks';
import { addBlock, docksOf, findBlock, ourId } from './conversion';
import type { Conversion, Made, SpecialRule } from './conversion';
import type { OldBlock } from './old-block';

// The old own-dictionary blocks use the dictionary named after this turtle.
function ownDictionary(conversion: Conversion, block: OldBlock): PlainValue {
  addBlock(conversion, ourId(block, 'n'), { name: 'ensemble.name' });
  return { block: ourId(block, 'n') };
}

function setOwnValue(conversion: Conversion, block: OldBlock): Made {
  const [keyDock = null, valueDock = null, nextDock = null] = docksOf(block);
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

/** The heap and dictionary blocks that need more than a plain rule, by old block name. */
export const DATA_SPECIALS: Readonly<Record<string, SpecialRule>> = {
  setDict2: setOwnValue,
  getDict2: getOwnValue,
  loadHeap,
};
