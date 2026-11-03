import { followRenames } from '@rbs/plugin-api';
import type { Incoming, IncomingChanges } from '@rbs/plugin-api';
import { soundInstrumentOf } from './media-state';

// The sound plugin's slot type for picking an instrument by its full name.
const INSTRUMENT_SLOT_TYPE = 'sound.instrument';

/** A sound file's instrument names the file's id, like `media.file-a1`, so an incoming one follows the file's id in the project. */
export function adjustIncoming(incoming: Incoming): IncomingChanges {
  const renames = new Map<string, string>();
  for (const [oldId, newId] of incoming.assetIds) {
    renames.set(soundInstrumentOf(oldId), soundInstrumentOf(newId));
  }
  return { slots: followRenames(incoming, INSTRUMENT_SLOT_TYPE, renames) };
}
