import {
  addBlock,
  docksOf,
  findBlock,
  ourId,
  placeholder,
  slotValue,
  valueBlock,
} from './conversion.ts';
import type { Conversion, Made } from './conversion.ts';
import type { Plain, V3Block } from './read-v3-file.ts';
import { asText, isLiteral, readLiteral, toPitchName } from './v3-literals.ts';

// A pitch typed with no octave is in octave 4, as in v3 and in our pitch slot.
const DEFAULT_OCTAVE = 4;
const PITCH_NAME_BLOCKS = new Set(['solfege', 'notename', 'text']);
const SCALE_DEGREE = /^(\d+)\s*([♯♭#b]?)$/;

function readOctave(conversion: Conversion, dock: number | null): number | undefined {
  const block = findBlock(conversion, dock);
  if (block === undefined) return DEFAULT_OCTAVE;
  if (block.name !== 'number') return undefined;
  const octave = Number(readLiteral('number', block.value));
  return Number.isInteger(octave) ? octave : undefined;
}

/** Our `music.pitch` slot value for v3's pitch name and octave docks. Undefined when it can't be written. */
// A name worked out while running fits only in octave 4, where our pitch slot reads a name alone.
export function readPitchPair(
  conversion: Conversion,
  nameDock: number | null,
  octaveDock: number | null,
): Plain | undefined {
  const nameBlock = findBlock(conversion, nameDock);
  const octave = readOctave(conversion, octaveDock);
  if (nameBlock === undefined || octave === undefined) return undefined;
  if (PITCH_NAME_BLOCKS.has(nameBlock.name)) {
    return { name: toPitchName(asText(readLiteral(nameBlock.name, nameBlock.value))), octave };
  }
  if (isLiteral(nameBlock.name) || octave !== DEFAULT_OCTAVE) return undefined;
  const id = valueBlock(conversion, nameBlock);
  return id === undefined ? undefined : { block: id };
}

// v3's scale degree name, like `3♭`, plays our scale degree inside a flat or sharp.
function convertScaleDegree(conversion: Conversion, block: V3Block, degreeText: string): Made {
  const [, octaveDock = null, nextDock = null] = docksOf(block);
  const [, degree = '1', accidental = ''] = SCALE_DEGREE.exec(degreeText) ?? [];
  const id = ourId(block);
  const octave = slotValue(conversion, octaveDock, '') ?? DEFAULT_OCTAVE;
  const scaleDegree = { name: 'music.scale-degree', slots: { degree: Number(degree), octave } };
  if (accidental === '') {
    addBlock(conversion, id, scaleDegree);
    return { id, nextDock };
  }
  const holder = accidental === '♯' || accidental === '#' ? 'music.sharp' : 'music.flat';
  addBlock(conversion, `${id}d`, scaleDegree);
  addBlock(conversion, id, { name: holder, inside: { do: `${id}d` } });
  return { id, nextDock };
}

/** v3's pitch block: a name and an octave, or a scale degree and an octave. */
export function convertPitch(conversion: Conversion, block: V3Block): Made {
  const [nameDock = null, octaveDock = null, nextDock = null] = docksOf(block);
  const nameBlock = findBlock(conversion, nameDock);
  if (nameBlock?.name === 'scaledegree2') {
    return convertScaleDegree(conversion, block, asText(nameBlock.value));
  }
  // v3 plays a pitch named "rest" as a rest.
  if (nameBlock?.name === 'text' && asText(nameBlock.value).toLowerCase() === 'rest') {
    addBlock(conversion, ourId(block), { name: 'music.rest' });
    return { id: ourId(block), nextDock };
  }
  const pitch = readPitchPair(conversion, nameDock, octaveDock);
  if (pitch === undefined) return placeholder(conversion, block, true);
  addBlock(conversion, ourId(block), { name: 'music.pitch', slots: { pitch } });
  return { id: ourId(block), nextDock };
}
