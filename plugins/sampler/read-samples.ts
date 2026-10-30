import { isPlainObject } from '@rbs/plugin-api';
import type {
  BlockId,
  PlainValue,
  Project,
  ProjectAsset,
  ProjectBlock,
  SlotDefinitions,
} from '@rbs/plugin-api';
import sampleInstrumentBlock from './blocks/sample-instrument';
import { HIGHEST_CENTS, LOWEST_CENTS, NOTE_NAMES, OCTAVES } from './center-pitch';

/** What one sample-instrument block says: its instrument's name, its sound file, and the pitch it was recorded at. */
export type Sample = {
  instrument: string;
  name: string;
  // Undefined until a file is chosen, or when the project lost the file's entry.
  asset: ProjectAsset | undefined;
  pitch: (typeof NOTE_NAMES)[number];
  octave: (typeof OCTAVES)[number];
  // How many cents higher the sample plays, -50 to 50.
  cents: number;
};

const SLOTS: SlotDefinitions = sampleInstrumentBlock.slots ?? {};

// A slot holding a plugged block, or no saved value, reads as the block's default.
function readSlot(block: ProjectBlock, slot: string): PlainValue | undefined {
  const saved = block.slots?.[slot];
  if (saved === undefined || (isPlainObject(saved) && 'block' in saved))
    return SLOTS[slot]?.default;
  return saved;
}

function readAsset(project: Project, block: ProjectBlock): ProjectAsset | undefined {
  const file = readSlot(block, 'file');
  if (!isPlainObject(file)) return undefined;
  return project.assets.find((asset) => asset.id === file.asset);
}

/** The instrument a custom-sample block plays: one for each sound file and pitch, like v3's `customsample_` instruments. */
export function customSampleInstrument(file: PlainValue, pitch: string, octave: number): string {
  const assetId = isPlainObject(file) && typeof file.asset === 'string' ? file.asset : '';
  return `sampler.file-${assetId}-${pitch}${String(octave)}`;
}

// Cents outside the slider's ends are kept to them, as the slot's rules fix them.
function readCents(block: ProjectBlock): number {
  const cents = readSlot(block, 'cents');
  if (typeof cents !== 'number') return 0;
  return Math.min(Math.max(cents, LOWEST_CENTS), HIGHEST_CENTS);
}

function readPitch(block: ProjectBlock): Pick<Sample, 'pitch' | 'octave' | 'cents'> {
  const pitch = readSlot(block, 'pitch');
  const octave = readSlot(block, 'octave');
  return {
    pitch: NOTE_NAMES.find((each) => each === pitch) ?? 'C',
    octave: OCTAVES.find((each) => each === octave) ?? 4,
    cents: readCents(block),
  };
}

/** The instrument a sample's name makes, named as the instrument slot reads typed text: `My Voice` gives `sampler.my-voice`. */
export function readSample(project: Project, block: ProjectBlock): Sample {
  const savedName = readSlot(block, 'name');
  const name = typeof savedName === 'string' ? savedName : 'sample';
  return {
    instrument: `sampler.${name.trim().toLowerCase().replaceAll(' ', '-')}`,
    name,
    asset: readAsset(project, block),
    ...readPitch(block),
  };
}

// A custom-sample block has the same file, pitch and octave slots, and no name of its own.
function readCustomSample(project: Project, block: ProjectBlock): Sample {
  const asset = readAsset(project, block);
  const { pitch, octave } = readPitch(block);
  return {
    instrument: customSampleInstrument(readSlot(block, 'file') ?? '', pitch, octave),
    name: asset?.name ?? '',
    asset,
    pitch,
    octave,
    cents: 0,
  };
}

/** Every sample-instrument and custom-sample block in the project, wherever it sits. */
export function readSamples(project: Project): Sample[] {
  return Object.values(project.blocks).flatMap((block) => {
    if (block.name === 'sampler.sample-instrument') return [readSample(project, block)];
    if (block.name === 'sampler.custom-sample') return [readCustomSample(project, block)];
    return [];
  });
}

/** The blocks straight inside a sampler block, top to bottom. */
export function listInside(project: Project, top: BlockId): BlockId[] {
  const ids: BlockId[] = [];
  for (let id = project.blocks[top]?.inside?.do; id !== undefined; id = project.blocks[id]?.next) {
    ids.push(id);
  }
  return ids;
}
