import type { PluginApi } from '@rbs/plugin-api';
import type { ScoreService } from '../score/services';
import type { ImportSongService } from './services';

// A drum slot saves the kit sound's short name: `snare` plays `drums.snare`.
const DRUM_PREFIX = 'drums.';

type GeneralMidi = Pick<ImportSongService, 'instrumentOf' | 'drumOf' | 'drumOfKeyAt'>;

/** The readers' General MIDI lookups, from the score service's one table, so a file the MIDI exporter writes reads back the same. */
export function generalMidiOf(api: PluginApi): GeneralMidi {
  const score = () => api.services.get<ScoreService>('score');
  return {
    instrumentOf: (program) => score().instrumentOf(program),
    drumOf: (key) => score().drumOf(key).slice(DRUM_PREFIX.length),
    drumOfKeyAt: (key, placed) =>
      score()
        .drumOfKeyAt(key, DRUM_PREFIX + placed)
        .slice(DRUM_PREFIX.length),
  };
}
