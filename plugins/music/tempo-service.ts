import type { PluginApi } from '@rbs/plugin-api';
import type { MusicTempoService } from './services';
import { TEMPO_SETTING } from './settings';

/** Makes the `music.tempo` service, which tells tools the project's starting tempo (07 §7). */
export function makeTempoService(api: PluginApi): MusicTempoService {
  return { projectTempo: () => api.settings.read(TEMPO_SETTING) };
}
