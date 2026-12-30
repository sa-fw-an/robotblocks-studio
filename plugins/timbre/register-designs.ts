import type { PluginApi } from '@rbs/plugin-api';
import type { SoundService } from '../sound/services';
import { NO_PLUGGED_VALUES, readDefinitions, workOutPlugged } from './plugged-values';
import { readDesigns } from './read-designs';

// What each instrument was last added to the sound service as, so an unchanged one isn't added again.
// Adding one again makes the sound service load it again, which holds a running program.
let added = new Map<string, string>();
// What the blocks plugged into the timbres last gave.
let pluggedValues = NO_PLUGGED_VALUES;

/** Forgets what was added, for a fresh start with a fresh sound service. */
export function forgetAddedDesigns(): void {
  added = new Map();
  pluggedValues = NO_PLUGGED_VALUES;
}

/** Adds each timbre block's instrument to the sound service, and gives back every instrument's name. */
export function registerDesigns(api: PluginApi): string[] {
  const sound = api.services.get<SoundService>('sound');
  const designs = readDesigns(api.program.read(), pluggedValues, readDefinitions(api));
  for (const { instrument, design } of designs) {
    const designText = JSON.stringify(design);
    if (added.get(instrument) === designText) continue;
    sound.registerInstrument(instrument, { kind: 'designed-synth', design });
    added.set(instrument, designText);
  }
  return designs.map((named) => named.instrument);
}

/** Works out the blocks plugged into the timbres, then adds each instrument with what they gave. */
export async function registerWorkedOutDesigns(api: PluginApi): Promise<string[]> {
  pluggedValues = await workOutPlugged(api);
  return registerDesigns(api);
}
