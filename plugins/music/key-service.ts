import type { PluginApi } from '@rbs/plugin-api';
import { C4_SEMITONE, pitchFromSemitone } from './pitch-hertz';
import { semitoneOfDegree } from './scales';
import type { MusicKeyService } from './services';
import { defaultTuning } from './thread-state';

/** Makes the `music.key` service, which names the notes of the project's key for a tool's rows. */
export function makeKeyService(api: PluginApi): MusicKeyService {
  return {
    scaleNotes(count) {
      const tuning = defaultTuning(api.settings);
      return Array.from({ length: count }, (_unused, degree) =>
        pitchFromSemitone(C4_SEMITONE + semitoneOfDegree(degree, tuning.scale), 'solfege', tuning),
      );
    },
  };
}
