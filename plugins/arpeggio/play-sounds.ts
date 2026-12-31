import type { PluginApi } from '@rbs/plugin-api';
import type { MusicTempoService } from '../music/services';
import type { PreviewStep, SoundService } from '../sound/services';
import type { Sound } from './marks';

const PREVIEW_INSTRUMENT = 'sound.electronic-synth';
const PREVIEW_CHANNEL = 'arpeggio';
const PREVIEW_VOLUME = 50;
const QUARTERS_PER_WHOLE_NOTE = 4;

// A rest plays nothing, but still takes its time.
function previewStep(api: PluginApi, sound: Sound): PreviewStep {
  const tempo = api.services.get<MusicTempoService>('music.tempo');
  const seconds = tempo.secondsOf(sound.wholeNotes * QUARTERS_PER_WHOLE_NOTE);
  if (sound.hz === undefined) return { seconds, notes: [], hits: [] };
  const note = {
    channel: PREVIEW_CHANNEL,
    instrument: PREVIEW_INSTRUMENT,
    hz: sound.hz,
    length: seconds,
    volume: PREVIEW_VOLUME,
  };
  return { seconds, notes: [note], hits: [] };
}

/** Plays a sound now, unless it is a rest. */
export function playSound(api: PluginApi, sound: Sound): void {
  for (const note of previewStep(api, sound).notes) {
    api.services.get<SoundService>('sound').playNow(note);
  }
}

/** Starts the sounds one after another as a preview on the sound clock, telling `showSound` which one sounds. Gives back its stop. */
export function startSounds(
  api: PluginApi,
  sounds: readonly Sound[],
  showSound: (index: number | undefined) => void,
): () => void {
  const steps = sounds.map((sound) => previewStep(api, sound));
  return api.services.get<SoundService>('sound').playPreview(steps, showSound);
}
