import { firstFreeName, followRenames } from '@rbs/plugin-api';
import type { Incoming, IncomingChanges, IncomingSlot, Project } from '@rbs/plugin-api';
import { readSample } from './read-samples';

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

/** An incoming sample whose instrument the project already has gets the first free name, and the
 *  incoming blocks that play it follow, so each keeps its own sound (05 §10). */
export function adjustIncoming(incoming: Incoming): IncomingChanges {
  const { project } = incoming;
  const projectInstruments = new Set(sampleInstruments(project));
  const taken = new Set([...projectInstruments, ...sampleInstruments(incoming.incoming)]);
  const isTaken = (name: string) => taken.has(instrumentNamed(project, name));
  const newNames = new Map<string, string>();
  const nameSlots: IncomingSlot[] = [];
  for (const [id, block] of Object.entries(incoming.incoming.blocks)) {
    if (block.name !== SAMPLE_BLOCK) continue;
    const sample = readSample(incoming.incoming, block);
    if (!projectInstruments.has(sample.instrument)) continue;
    const newName = newNames.get(sample.instrument) ?? firstFreeName(sample.name.trim(), isTaken);
    taken.add(instrumentNamed(project, newName));
    newNames.set(sample.instrument, newName);
    nameSlots.push({ block: id, slot: 'name', value: newName });
  }
  const renames = new Map(
    [...newNames].map(([instrument, name]) => [instrument, instrumentNamed(project, name)]),
  );
  return { slots: [...nameSlots, ...followRenames(incoming, INSTRUMENT_SLOT_TYPE, renames)] };
}
