import { changesForNewNames, firstFreeName, followRenames, pluggedBlockId } from '@rbs/plugin-api';
import type {
  Change,
  ComingStep,
  Incoming,
  IncomingChanges,
  IncomingSlot,
  ProjectBlock,
} from '@rbs/plugin-api';
import { findStackTops } from './mouth-chain';
import { instrumentOf, readSlot } from './read-designs';

// The sound plugin's slot type for picking an instrument by its full name.
const INSTRUMENT_SLOT_TYPE = 'sound.instrument';

function withName(timbre: ProjectBlock, name: string): ProjectBlock {
  return { ...timbre, slots: { ...timbre.slots, name } };
}

// The first free name for a timbre, checked by the instrument it would make.
function freeName(timbre: ProjectBlock, taken: Set<string>): string {
  const word = String(readSlot(timbre, 'name')).trim();
  const name = firstFreeName(word, (each) => taken.has(instrumentOf(withName(timbre, each))));
  taken.add(instrumentOf(withName(timbre, name)));
  return name;
}

/** An incoming timbre whose instrument the project already makes gets the first free name, and the
 *  incoming blocks that play it follow, so each keeps its own sound. */
export function adjustIncoming(incoming: Incoming): IncomingChanges {
  const projectInstruments = new Set(
    findStackTops(incoming.project, 'timbre.timbre').map((top) =>
      instrumentOf(incoming.project.blocks[top] ?? { name: 'timbre.timbre' }),
    ),
  );
  const incomingTimbres = Object.entries(incoming.incoming.blocks).filter(
    ([, block]) => block.name === 'timbre.timbre',
  );
  const taken = new Set([
    ...projectInstruments,
    ...incomingTimbres.map(([, block]) => instrumentOf(block)),
  ]);
  const newNames = new Map<string, string>();
  const nameSlots: IncomingSlot[] = [];
  for (const [id, timbre] of incomingTimbres) {
    // A name from a plugged block stays, as a new one would pull that block out.
    if (pluggedBlockId(timbre.slots?.name) !== undefined) continue;
    const instrument = instrumentOf(timbre);
    if (!projectInstruments.has(instrument)) continue;
    const name = newNames.get(instrument) ?? freeName(timbre, taken);
    newNames.set(instrument, name);
    nameSlots.push({ block: id, slot: 'name', value: name });
  }
  const renames = new Map(
    [...newNames].map(([instrument, name]) => [
      instrument,
      instrumentOf({ name: 'timbre.timbre', slots: { name } }),
    ]),
  );
  return { slots: [...nameSlots, ...followRenames(incoming, INSTRUMENT_SLOT_TYPE, renames)] };
}

/** A timbre typed another name takes the blocks that play it along, and never the name of another timbre. */
export function followNewNames(coming: ComingStep): Change[] {
  return changesForNewNames(coming, {
    block: 'timbre.timbre',
    slot: 'name',
    slotType: INSTRUMENT_SLOT_TYPE,
    nameOf: instrumentOf,
  });
}
