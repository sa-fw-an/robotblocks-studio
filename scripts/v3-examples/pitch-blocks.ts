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
// The holder that plays a scale degree with each accidental v3's plus can join to it; natural needs none.
const ACCIDENTAL_HOLDERS: Record<string, string | undefined> = {
  sharp: 'music.sharp',
  flat: 'music.flat',
  natural: undefined,
};
const SIGN_HOLDERS: Record<string, string | undefined> = {
  '♯': 'music.sharp',
  '#': 'music.sharp',
  '♭': 'music.flat',
  b: 'music.flat',
};

function readOctave(conversion: Conversion, dock: number | null): number | undefined {
  const block = findBlock(conversion, dock);
  if (block === undefined) return DEFAULT_OCTAVE;
  if (block.name !== 'number') return undefined;
  const octave = Number(readLiteral('number', block.value));
  return Number.isInteger(octave) ? octave : undefined;
}

// Our plus joins a name and an octave worked out while running, like "fa" and 3, into "fa3", which our pitch slot reads.
function joinNameAndOctave(
  conversion: Conversion,
  nameDock: number | null,
  octaveDock: number | null,
): Plain | undefined {
  const nameBlock = findBlock(conversion, nameDock);
  const name = slotValue(conversion, nameDock, '');
  const octave = slotValue(conversion, octaveDock, '') ?? DEFAULT_OCTAVE;
  if (nameBlock === undefined || name === undefined) return undefined;
  const id = `${ourId(nameBlock)}o`;
  addBlock(conversion, id, { name: 'logic.plus', slots: { left: name, right: octave } });
  return { block: id };
}

/** Our `music.pitch` slot value for v3's pitch name and octave docks. Undefined when it can't be written. */
export function readPitchPair(
  conversion: Conversion,
  nameDock: number | null,
  octaveDock: number | null,
): Plain | undefined {
  const nameBlock = findBlock(conversion, nameDock);
  const octave = readOctave(conversion, octaveDock);
  if (nameBlock === undefined) return undefined;
  if (octave === undefined) return joinNameAndOctave(conversion, nameDock, octaveDock);
  if (PITCH_NAME_BLOCKS.has(nameBlock.name)) {
    return { name: toPitchName(asText(readLiteral(nameBlock.name, nameBlock.value))), octave };
  }
  if (isLiteral(nameBlock.name)) return undefined;
  // A name worked out while running fits octave 4 alone, where our pitch slot reads a name by itself.
  if (octave !== DEFAULT_OCTAVE) return joinNameAndOctave(conversion, nameDock, octaveDock);
  const id = valueBlock(conversion, nameBlock);
  return id === undefined ? undefined : { block: id };
}

// A scale degree, inside a sharp or flat holder when it has one.
function addScaleDegree(
  conversion: Conversion,
  id: string,
  slots: Record<string, Plain>,
  holder: string | undefined,
): void {
  const scaleDegree = { name: 'music.scale-degree', slots };
  if (holder === undefined) {
    addBlock(conversion, id, scaleDegree);
    return;
  }
  addBlock(conversion, `${id}d`, scaleDegree);
  addBlock(conversion, id, { name: holder, inside: { do: `${id}d` } });
}

// v3's scale degree name, like `3♭`, plays our scale degree inside a flat or sharp.
function convertScaleDegree(conversion: Conversion, block: V3Block, degreeText: string): Made {
  const [, octaveDock = null, nextDock = null] = docksOf(block);
  const [, degree = '1', sign = ''] = SCALE_DEGREE.exec(degreeText) ?? [];
  const octave = slotValue(conversion, octaveDock, '') ?? DEFAULT_OCTAVE;
  const slots = { degree: Number(degree), octave };
  addScaleDegree(conversion, ourId(block), slots, SIGN_HOLDERS[sign]);
  return { id: ourId(block), nextDock };
}

// Inside a pitch, v3's plus joins a scale degree worked out while running and an accidental, like 3 and ♯.
function convertJoinedDegree(conversion: Conversion, block: V3Block, plus: V3Block): Made {
  const [, octaveDock = null, nextDock = null] = docksOf(block);
  const parts = docksOf(plus).map((dock) => findBlock(conversion, dock));
  const accidentalIndex = parts.findIndex((part) => part?.name === 'accidentalname');
  const accidental = asText(readLiteral('accidentalname', parts[accidentalIndex]?.value));
  const degree = slotValue(conversion, docksOf(plus)[1 - accidentalIndex] ?? null, '');
  if (!(accidental in ACCIDENTAL_HOLDERS) || degree === undefined) {
    return placeholder(conversion, block, true);
  }
  const octave = slotValue(conversion, octaveDock, '') ?? DEFAULT_OCTAVE;
  addScaleDegree(conversion, ourId(block), { degree, octave }, ACCIDENTAL_HOLDERS[accidental]);
  return { id: ourId(block), nextDock };
}

// The plus that joins a scale degree and an accidental, if the pitch's name is one.
function joinedDegreeOf(
  conversion: Conversion,
  nameBlock: V3Block | undefined,
): V3Block | undefined {
  if (nameBlock?.name !== 'plus' && nameBlock?.name !== 'plus2') return undefined;
  const parts = docksOf(nameBlock).map((dock) => findBlock(conversion, dock));
  return parts.some((part) => part?.name === 'accidentalname') ? nameBlock : undefined;
}

// v3 plays a pitch named "rest" as a rest.
function isRest(nameBlock: V3Block | undefined): boolean {
  return nameBlock?.name === 'text' && asText(nameBlock.value).toLowerCase() === 'rest';
}

/** v3's pitch block: a name and an octave, or a scale degree and an octave. */
export function convertPitch(conversion: Conversion, block: V3Block): Made {
  const [nameDock = null, octaveDock = null, nextDock = null] = docksOf(block);
  const nameBlock = findBlock(conversion, nameDock);
  if (nameBlock?.name === 'scaledegree2') {
    return convertScaleDegree(conversion, block, asText(nameBlock.value));
  }
  const joinedDegree = joinedDegreeOf(conversion, nameBlock);
  if (joinedDegree !== undefined) return convertJoinedDegree(conversion, block, joinedDegree);
  if (isRest(nameBlock)) {
    addBlock(conversion, ourId(block), { name: 'music.rest' });
    return { id: ourId(block), nextDock };
  }
  const pitch = readPitchPair(conversion, nameDock, octaveDock);
  if (pitch === undefined) return placeholder(conversion, block, true);
  addBlock(conversion, ourId(block), { name: 'music.pitch', slots: { pitch } });
  return { id: ourId(block), nextDock };
}

// v3's random gives a solfège name between two names (v3 MathUtility.doRandom), like our random-solfege.
/** v3's random between two solfège names. Undefined for any other random, which our number random takes. */
export function randomPitchName(conversion: Conversion, block: V3Block): Made | undefined {
  const ends = docksOf(block).map((dock) => findBlock(conversion, dock));
  if (!ends.every((end) => end?.name === 'solfege')) return undefined;
  const [from = 'do', to = 'ti'] = ends.map((end) => toPitchName(asText(end?.value)));
  addBlock(conversion, ourId(block), { name: 'music.random-solfege', slots: { from, to } });
  return { id: ourId(block), nextDock: null };
}
