import type { PluginApi } from '@rbs/plugin-api';
import { pitchToTextInStyle } from './pitch-names';
import type { MusicWordsService } from './services';
import { PITCH_NAMES_SETTING } from './settings';

/** Makes the `music.words` service, which shows a pitch a tool spelled itself in the person's pitch names, and names modes. */
export function makeWordsService(api: PluginApi): MusicWordsService {
  return {
    pitchWords: (pitch) => pitchToTextInStyle(pitch, api.settings.read(PITCH_NAMES_SETTING)),
    modeWords: (mode) => api.text.find(`set-key.options.${mode}`),
  };
}
