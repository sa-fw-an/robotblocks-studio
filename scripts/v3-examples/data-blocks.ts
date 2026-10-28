import { addBlock, docksOf, findBlock, ourId, placeholder, slotValue } from './conversion.ts';
import type { Conversion, Made, SpecialRule } from './conversion.ts';
import type { Plain, V3Block } from './read-v3-file.ts';

// v3's own-dictionary blocks use the dictionary named after this turtle (v3 DictBlocks.js, setDict2).
function ownDictionary(conversion: Conversion, block: V3Block): Plain {
  addBlock(conversion, ourId(block, 'n'), { name: 'ensemble.name' });
  return { block: ourId(block, 'n') };
}

function setOwnValue(conversion: Conversion, block: V3Block): Made {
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

function getOwnValue(conversion: Conversion, block: V3Block): Made {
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

// v3's open-file block keeps the file's name and text in the project: [name, text].
function fileTextOf(file: V3Block | undefined): string | undefined {
  if (file?.name !== 'loadFile' || !Array.isArray(file.value)) return undefined;
  const text = file.value[1];
  return typeof text === 'string' ? text : undefined;
}

// The converter can't add files to this browser, so the heap text v3 kept goes into set heap, which acts the same.
function loadHeap(conversion: Conversion, block: V3Block): Made {
  const [fileDock = null, nextDock = null] = docksOf(block);
  const text = fileTextOf(findBlock(conversion, fileDock));
  if (text === undefined) return placeholder(conversion, block, true);
  addBlock(conversion, ourId(block), { name: 'data.set-heap', slots: { heap: text } });
  return { id: ourId(block), nextDock };
}

/** The heap and dictionary blocks that need more than a plain rule, by v3 name. */
export const DATA_SPECIALS: Readonly<Record<string, SpecialRule>> = {
  setDict2: setOwnValue,
  getDict2: getOwnValue,
  loadHeap,
};
