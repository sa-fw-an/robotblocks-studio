import type { PluginApi } from '@rbs/plugin-api';
import type { SoundService } from '../sound/services';
import { readDesigns } from './read-designs';

// What each instrument was last added to the sound service as, so an unchanged one isn't added again.
// Adding one again makes the sound service load it again, which holds a running program (07 §10.2).
let added = new Map<string, string>();

/** Forgets what was added, for a fresh start with a fresh sound service. */
export function forgetAddedDesigns(): void {
  added = new Map();
}

/** Adds each timbre block's instrument to the sound service, and gives back every instrument's name. */
export function registerDesigns(api: PluginApi): string[] {
  const sound = api.services.get<SoundService>('sound');
  const designs = readDesigns(api.program.read());
  for (const { instrument, design } of designs) {
    const designText = JSON.stringify(design);
    if (added.get(instrument) === designText) continue;
    sound.registerInstrument(instrument, { kind: 'designed-synth', design });
    added.set(instrument, designText);
  }
  return designs.map((named) => named.instrument);
}
