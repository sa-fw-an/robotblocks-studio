import type { PluginApi } from '@rbs/plugin-api';
import { instrumentName, KIT, NOISES } from './kit';
import type { DrumsNamesService } from './services';

// The same words the drum wheel and the noise dropdown show.
function nameOf(api: PluginApi, instrument: string): string {
  const kitSound = KIT.find((sound) => instrumentName(sound) === instrument);
  if (kitSound !== undefined) return api.text.find(`sounds.${kitSound.id}`);
  const noise = NOISES.find((sound) => instrumentName(sound) === instrument);
  if (noise !== undefined) return api.text.find(`play-noise.options.${noise.id}`);
  return instrument;
}

/** The `drums.names` service, which finds its words in the language shown each time it is asked. */
export function makeNamesService(api: PluginApi): DrumsNamesService {
  return {
    nameOf: (instrument) => nameOf(api, instrument),
    kindOf: (instrument) => KIT.find((sound) => instrumentName(sound) === instrument)?.kind,
  };
}
