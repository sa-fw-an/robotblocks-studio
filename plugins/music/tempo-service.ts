import type { PluginApi } from '@rbs/plugin-api';
import type { MusicTempoService } from './services';
import { HIGHEST_TEMPO, LOWEST_TEMPO, TEMPO_SETTING } from './settings';

const SECONDS_PER_MINUTE = 60;

/** Makes the `music.tempo` service, which tells tools the project's starting tempo and how long notes last at it. */
export function makeTempoService(api: PluginApi): MusicTempoService {
  const projectTempo = () => api.settings.read(TEMPO_SETTING);
  return {
    projectTempo,
    secondsOf: (quarterNotes) => (quarterNotes * SECONDS_PER_MINUTE) / projectTempo(),
    isTempo: (bpm) => bpm >= LOWEST_TEMPO && bpm <= HIGHEST_TEMPO,
  };
}
