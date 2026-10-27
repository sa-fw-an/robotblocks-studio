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
import { NOTE_NAMES, OCTAVES } from './center-pitch';

/** What one sample-instrument block says: its instrument's name, its sound file, and the pitch it was recorded at. */
export type Sample = {
  instrument: string;
  name: string;
  // Undefined until a file is chosen, or when the project lost the file's entry.
  asset: ProjectAsset | undefined;
  pitch: (typeof NOTE_NAMES)[number];
  octave: (typeof OCTAVES)[number];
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

/** The instrument a sample's name makes, named as the instrument slot reads typed text: `My Voice` gives `sampler.my-voice`. */
export function readSample(project: Project, block: ProjectBlock): Sample {
  const savedName = readSlot(block, 'name');
  const name = typeof savedName === 'string' ? savedName : 'sample';
  const pitch = readSlot(block, 'pitch');
  const octave = readSlot(block, 'octave');
  return {
    instrument: `sampler.${name.trim().toLowerCase().replaceAll(' ', '-')}`,
    name,
    asset: readAsset(project, block),
    pitch: NOTE_NAMES.find((each) => each === pitch) ?? 'C',
    octave: OCTAVES.find((each) => each === octave) ?? 4,
  };
}

/** Every sample-instrument block in the project, wherever it sits. */
export function readSamples(project: Project): Sample[] {
  return Object.values(project.blocks)
    .filter((block) => block.name === 'sampler.sample-instrument')
    .map((block) => readSample(project, block));
}

/** The blocks straight inside a sampler block, top to bottom. */
export function listInside(project: Project, top: BlockId): BlockId[] {
  const ids: BlockId[] = [];
  for (let id = project.blocks[top]?.inside?.do; id !== undefined; id = project.blocks[id]?.next) {
    ids.push(id);
  }
  return ids;
}
