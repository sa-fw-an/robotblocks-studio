import { changesForNewNames, firstFreeName, followRenames, pluggedBlockId } from '@rbs/plugin-api';
import type {
  Change,
  ComingStep,
  Incoming,
  IncomingChanges,
  IncomingSlot,
  Project,
} from '@rbs/plugin-api';
import { NOTE_NAMES, OCTAVES } from './center-pitch';
import { customSampleInstrument, readSample } from './read-samples';

// The sound plugin's slot type for picking an instrument by its full name.
const INSTRUMENT_SLOT_TYPE = 'sound.instrument';
const SAMPLE_BLOCK = 'sampler.sample-instrument';

// The instrument a sample with this name makes, like `sampler.my-voice`.
function instrumentNamed(project: Project, name: string): string {
  return readSample(project, { name: SAMPLE_BLOCK, slots: { name } }).instrument;
}

function sampleInstruments(project: Project): string[] {
  return Object.values(project.blocks)
    .filter((block) => block.name === SAMPLE_BLOCK)
    .map((block) => readSample(project, block).instrument);
}

// A custom sample's instrument names its file's id, like `sampler.file-a1-C4`, so it follows the file's id in the project.
function fileInstrumentRenames(assetIds: Incoming['assetIds']): Map<string, string> {
  const renames = new Map<string, string>();
  for (const [oldId, newId] of assetIds) {
    for (const pitch of NOTE_NAMES) {
      for (const octave of OCTAVES) {
        const oldInstrument = customSampleInstrument({ asset: oldId }, pitch, octave);
        renames.set(oldInstrument, customSampleInstrument({ asset: newId }, pitch, octave));
      }
    }
  }
  return renames;
}

/** An incoming sample whose instrument the project already has gets the first free name, and the
 *  incoming blocks that play it follow, so each keeps its own sound. */
export function adjustIncoming(incoming: Incoming): IncomingChanges {
  const { project } = incoming;
  const projectInstruments = new Set(sampleInstruments(project));
  const taken = new Set([...projectInstruments, ...sampleInstruments(incoming.incoming)]);
  const isTaken = (name: string) => taken.has(instrumentNamed(project, name));
  const newNames = new Map<string, string>();
  const nameSlots: IncomingSlot[] = [];
  for (const [id, block] of Object.entries(incoming.incoming.blocks)) {
    // A name from a plugged block stays, as a new one would pull that block out.
    if (block.name !== SAMPLE_BLOCK || pluggedBlockId(block.slots?.name) !== undefined) continue;
    const sample = readSample(incoming.incoming, block);
    if (!projectInstruments.has(sample.instrument)) continue;
    const newName = newNames.get(sample.instrument) ?? firstFreeName(sample.name.trim(), isTaken);
    taken.add(instrumentNamed(project, newName));
    newNames.set(sample.instrument, newName);
    nameSlots.push({ block: id, slot: 'name', value: newName });
  }
  const renames = fileInstrumentRenames(incoming.assetIds);
  for (const [instrument, name] of newNames)
    renames.set(instrument, instrumentNamed(project, name));
  return { slots: [...nameSlots, ...followRenames(incoming, INSTRUMENT_SLOT_TYPE, renames)] };
}

/** A sample typed another name takes the blocks that play it along, and never the name of another sample. */
export function followNewNames(coming: ComingStep): Change[] {
  return changesForNewNames(coming, {
    block: SAMPLE_BLOCK,
    slot: 'name',
    slotType: INSTRUMENT_SLOT_TYPE,
    nameOf: (block) => readSample(coming.project, block).instrument,
  });
}
