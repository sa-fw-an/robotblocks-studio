import { isList } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import { convertChain, isFileText, placeholder, slotValue } from './convert-blocks';
import { addBlock, docksOf, findBlock, ourId } from './conversion';
import type { Conversion, Made, SpecialRule } from './conversion';
import { literalAt } from './fixed-text';
import type { OldBlock } from './old-block';
import { toNoteName } from './sample-pitch';

const HIGHEST_OCTAVE = 9;

// A file slot's value: the picture or sound kept from this `data:` text. Undefined when it wasn't kept.
function keptFile(
  conversion: Conversion,
  dataText: PlainValue | undefined,
): PlainValue | undefined {
  const asset = typeof dataText === 'string' ? conversion.files.idOf.get(dataText) : undefined;
  return asset === undefined ? undefined : { asset };
}

// The old media block holds its picture as a `data:` text; ours points its file slot at it, kept as an asset.
function mediaPicture(conversion: Conversion, block: OldBlock): Made {
  const file = keptFile(conversion, block.value);
  addBlock(conversion, ourId(block), {
    name: 'media.image',
    slots: file === undefined ? {} : { file },
  });
  return { id: ourId(block), nextDock: null };
}

// A picture written straight into the slot becomes an image block of the kept picture; a web address is left out.
function pictureSlot(
  conversion: Conversion,
  block: OldBlock,
  dock: number | null,
): PlainValue | undefined {
  const value = slotValue(conversion, dock, '');
  if (!isFileText(value)) return value;
  const file = keptFile(conversion, value);
  if (file === undefined) return undefined;
  addBlock(conversion, ourId(block, 'i'), { name: 'media.image', slots: { file } });
  return { block: ourId(block, 'i') };
}

function withPicture(blockName: string, sizeSlot: string, pictureSlotName: string): SpecialRule {
  return (conversion, block) => {
    const [sizeDock = null, pictureDock = null, nextDock = null] = docksOf(block);
    const slots: Record<string, PlainValue> = {};
    const size = slotValue(conversion, sizeDock, '');
    const picture = pictureSlot(conversion, block, pictureDock);
    if (size !== undefined) slots[sizeSlot] = size;
    if (picture !== undefined) slots[pictureSlotName] = picture;
    addBlock(conversion, ourId(block), { name: blockName, slots });
    return { id: ourId(block), nextDock };
  };
}

function readOctave(conversion: Conversion, dock: number | null): number | undefined {
  const octave = Number(literalAt(conversion, dock));
  return Number.isInteger(octave) && octave >= 0 && octave <= HIGHEST_OCTAVE ? octave : undefined;
}

// An audio file block's value is the file's [name, `data:` text].
function soundIn(audioFile: OldBlock | undefined): PlainValue | undefined {
  return audioFile?.name === 'audiofile' && isList(audioFile.value)
    ? audioFile.value[1]
    : undefined;
}

// The old custom sample holds an audio file block, whose value is the file's [name, `data:` text].
function sampleSlots(
  conversion: Conversion,
  block: OldBlock,
): Record<string, PlainValue> | undefined {
  const [fileDock = null, pitchDock = null, octaveDock = null] = docksOf(block);
  const pitch = toNoteName(literalAt(conversion, pitchDock) ?? '');
  const octave = readOctave(conversion, octaveDock);
  if (pitch === undefined || octave === undefined) return undefined;
  const slots: Record<string, PlainValue> = { pitch, octave };
  const file = keptFile(conversion, soundIn(findBlock(conversion, fileDock)));
  if (file !== undefined) slots.file = file;
  return slots;
}

function customSample(conversion: Conversion, block: OldBlock): Made {
  const slots = sampleSlots(conversion, block);
  if (slots === undefined) return placeholder(conversion, block, false);
  addBlock(conversion, ourId(block), { name: 'sampler.custom-sample', slots });
  return { id: ourId(block), nextDock: null };
}

// The custom sample of the set instrument first inside the old sampler, if it has one.
function sampleInSampler(
  conversion: Conversion,
  first: OldBlock | undefined,
): OldBlock | undefined {
  if (first?.name !== 'settimbre') return undefined;
  const sample = findBlock(conversion, docksOf(first)[0] ?? null);
  return sample?.name === 'customsample' ? sample : undefined;
}

// The old sampler holds a set instrument of a custom sample; our Sampler tool edits the sample
// instrument block inside it, so the sample becomes one, and the blocks after it stay.
function samplerInside(conversion: Conversion, insideDock: number | null): string | undefined {
  const first = findBlock(conversion, insideDock);
  const sample = sampleInSampler(conversion, first);
  const slots = sample === undefined ? undefined : sampleSlots(conversion, sample);
  if (first === undefined || slots === undefined) return convertChain(conversion, insideDock);
  const below = convertChain(conversion, docksOf(first)[2] ?? null);
  addBlock(conversion, ourId(first), {
    name: 'sampler.sample-instrument',
    slots,
    ...(below !== undefined && { next: below }),
  });
  return ourId(first);
}

function sampler(conversion: Conversion, block: OldBlock): Made {
  const [insideDock = null, nextDock = null] = docksOf(block);
  const inside = samplerInside(conversion, insideDock);
  addBlock(conversion, ourId(block), {
    name: 'sampler.sampler',
    inside: inside === undefined ? {} : { do: inside },
  });
  return { id: ourId(block), nextDock };
}

/** The picture and sound file blocks that need more than a plain rule, by old block name. */
export const MEDIA_SPECIALS: Readonly<Record<string, SpecialRule>> = {
  media: mediaPicture,
  turtleshell: withPicture('media.costume', 'size', 'picture'),
  show: withPicture('media.show', 'size', 'what'),
  customsample: customSample,
  sampler,
};
