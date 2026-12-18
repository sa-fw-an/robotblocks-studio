import type { PluginApi } from '@rbs/plugin-api';
import type { MusicTuningService } from '../music/services';

/** Every temperament the tool offers: music's own, then the project's named ones. */
export function allTemperaments(tuning: MusicTuningService): string[] {
  return [...tuning.temperamentNames(), ...tuning.namedTemperaments()];
}

// A named temperament is shown by the name people gave it; music's own have words in each language.
/** The words for a temperament, like `just intonation` or `my tuning`. */
export function temperamentWords(api: PluginApi, name: string): string {
  const tuning = api.services.get<MusicTuningService>('music.tuning');
  if (tuning.namedTemperaments().includes(name)) return name;
  return api.text.find(`temperaments.${name}`);
}
