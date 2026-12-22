import type { PlainValue } from '@rbs/plugin-api';
import { placeholder, slotValue } from './convert-blocks';
import { addBlock, docksOf, findBlock, ourId } from './conversion';
import type { Conversion, Made } from './conversion';
import { lookUp } from './look-up';
import type { OldBlock } from './old-block';
import { asText, isLiteral, readLiteral, toPitchName } from './old-values';

// A pitch typed with no octave is in octave 4, in the old app and in our pitch slot.
const DEFAULT_OCTAVE = 4;
const PITCH_NAME_BLOCKS = new Set(['solfege', 'notename', 'eastindiansolfege', 'text']);
// The old words for an octave counted from the last note.
const OCTAVE_WORDS = ['current', 'next', 'previous'];
const SCALE_DEGREE = /^(\d+)\s*([♯♭#b]?)$/;
// The holder that plays a scale degree with each accidental the old plus can join to it; natural needs none.
const ACCIDENTAL_HOLDERS: Record<string, string | undefined> = {
  sharp: 'music.sharp',
  flat: 'music.flat',
  natural: undefined,
};
const SIGN_HOLDERS: Record<string, string> = {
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

// The old number to pitch gives only a name, like G; ours gives a pitch with its own octave, like G5.
function pitchNameValue(conversion: Conversion, nameDock: number | null): PlainValue | undefined {
  const nameBlock = findBlock(conversion, nameDock);
  const name = slotValue(conversion, nameDock, '');
  if (name === undefined || nameBlock?.name !== 'number2pitch') return name;
  const id = ourId(nameBlock, 'n');
  addBlock(conversion, id, { name: 'music.pitch-as', slots: { pitch: name, as: 'alphabet' } });
  return { block: id };
}

// Our plus joins a name and an octave worked out while running, like "fa" and 3, into "fa3", which our pitch slot reads.
function joinNameAndOctave(
  conversion: Conversion,
  nameDock: number | null,
  octaveDock: number | null,
): PlainValue | undefined {
  const nameBlock = findBlock(conversion, nameDock);
  const name = pitchNameValue(conversion, nameDock);
  const octave = slotValue(conversion, octaveDock, '') ?? DEFAULT_OCTAVE;
  if (nameBlock === undefined || name === undefined) return undefined;
  const id = `${ourId(nameBlock)}o`;
  addBlock(conversion, id, { name: 'logic.plus', slots: { left: name, right: octave } });
  return { block: id };
}

/** Our `music.pitch` slot value for the old pitch name and octave docks. Undefined when it can't be written. */
export function readPitchPair(
  conversion: Conversion,
  nameDock: number | null,
  octaveDock: number | null,
): PlainValue | undefined {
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
  return pitchNameValue(conversion, nameDock);
}

// A scale degree, inside a sharp or flat holder when it has one.
function addScaleDegree(
  conversion: Conversion,
  id: string,
  slots: Record<string, PlainValue>,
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

// The old octave can be a word, like next, which places the pitch by the last note.
function octaveWordOf(conversion: Conversion, octaveDock: number | null): string | undefined {
  const octave = findBlock(conversion, octaveDock);
  const word = octave?.name === 'text' ? asText(octave.value).trim().toLowerCase() : '';
  return OCTAVE_WORDS.includes(word) ? word : undefined;
}

// The old scale degree name, like `3♭`, plays our scale degree inside a flat or sharp. Ours needs its octave as a number.
function convertScaleDegree(conversion: Conversion, block: OldBlock, degreeText: string): Made {
  const [, octaveDock = null, nextDock = null] = docksOf(block);
  if (octaveWordOf(conversion, octaveDock) !== undefined) {
    return placeholder(conversion, block, true);
  }
  const [, degree = '1', sign = ''] = SCALE_DEGREE.exec(degreeText) ?? [];
  const octave = slotValue(conversion, octaveDock, '') ?? DEFAULT_OCTAVE;
  const slots = { degree: Number(degree), octave };
  addScaleDegree(conversion, ourId(block), slots, lookUp(SIGN_HOLDERS, sign));
  return { id: ourId(block), nextDock };
}

// Inside a pitch, the old plus joins a scale degree worked out while running and an accidental, like 3 and ♯.
function convertJoinedDegree(conversion: Conversion, block: OldBlock, plus: OldBlock): Made {
  const [, octaveDock = null, nextDock = null] = docksOf(block);
  const parts = docksOf(plus).map((dock) => findBlock(conversion, dock));
  const accidentalIndex = parts.findIndex((part) => part?.name === 'accidentalname');
  const accidental = asText(readLiteral('accidentalname', parts[accidentalIndex]?.value));
  const degree = slotValue(conversion, docksOf(plus)[1 - accidentalIndex] ?? null, '');
  if (!Object.hasOwn(ACCIDENTAL_HOLDERS, accidental) || degree === undefined) {
    return placeholder(conversion, block, true);
  }
  const octave = slotValue(conversion, octaveDock, '') ?? DEFAULT_OCTAVE;
  const holder = lookUp(ACCIDENTAL_HOLDERS, accidental);
  addScaleDegree(conversion, ourId(block), { degree, octave }, holder);
  return { id: ourId(block), nextDock };
}

// The plus that joins a scale degree and an accidental, if the pitch's name is one.
function joinedDegreeOf(
  conversion: Conversion,
  nameBlock: OldBlock | undefined,
): OldBlock | undefined {
  if (nameBlock?.name !== 'plus' && nameBlock?.name !== 'plus2') return undefined;
  const parts = docksOf(nameBlock).map((dock) => findBlock(conversion, dock));
  return parts.some((part) => part?.name === 'accidentalname') ? nameBlock : undefined;
}

// The pitch block's name and octave: our pitch, or our relative pitch when the octave is a word.
function convertNamedPitch(conversion: Conversion, block: OldBlock): Made {
  const [nameDock = null, octaveDock = null, nextDock = null] = docksOf(block);
  const octave = octaveWordOf(conversion, octaveDock);
  const name = octave === undefined ? undefined : pitchNameValue(conversion, nameDock);
  if (octave !== undefined && name !== undefined) {
    addBlock(conversion, ourId(block), { name: 'music.relative-pitch', slots: { name, octave } });
    return { id: ourId(block), nextDock };
  }
  const pitch = readPitchPair(conversion, nameDock, octaveDock);
  if (pitch === undefined) return placeholder(conversion, block, true);
  addBlock(conversion, ourId(block), { name: 'music.pitch', slots: { pitch } });
  return { id: ourId(block), nextDock };
}

// The old app plays a pitch named "rest" as a rest.
function isRest(nameBlock: OldBlock | undefined): boolean {
  return nameBlock?.name === 'text' && asText(nameBlock.value).toLowerCase() === 'rest';
}

/** The old pitch block: a name and an octave, or a scale degree and an octave. */
export function convertPitch(conversion: Conversion, block: OldBlock): Made {
  const [nameDock = null, , nextDock = null] = docksOf(block);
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
  return convertNamedPitch(conversion, block);
}

/** The old random between two solfège names, like our random-solfege. Undefined for any other random. */
export function randomPitchName(conversion: Conversion, block: OldBlock): Made | undefined {
  const ends = docksOf(block).map((dock) => findBlock(conversion, dock));
  if (!ends.every((end) => end?.name === 'solfege')) return undefined;
  const [from = 'do', to = 'ti'] = ends.map((end) => toPitchName(asText(end?.value)));
  addBlock(conversion, ourId(block), { name: 'music.random-solfege', slots: { from, to } });
  return { id: ourId(block), nextDock: null };
}

/** The old note to frequency: our pitch to hertz, of the same name and octave. */
export function convertToFrequency(conversion: Conversion, block: OldBlock): Made {
  const [nameDock = null, octaveDock = null] = docksOf(block);
  const pitch = readPitchPair(conversion, nameDock, octaveDock);
  if (pitch === undefined) return placeholder(conversion, block, false);
  addBlock(conversion, ourId(block), { name: 'music.pitch-to-hertz', slots: { pitch } });
  return { id: ourId(block), nextDock: null };
}
