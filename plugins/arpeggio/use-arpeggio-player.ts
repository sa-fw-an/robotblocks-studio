import { useEffect, useRef, useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { MusicTempoService } from '../music/services';
import type { PreviewStep, SoundService } from '../sound/services';
import type { Sound } from './marks';

const PREVIEW_INSTRUMENT = 'sound.electronic-synth';
const PREVIEW_CHANNEL = 'arpeggio';
const PREVIEW_VOLUME = 50;
const SECONDS_PER_MINUTE = 60;
// The tempo counts quarter notes a minute.
const BEATS_PER_WHOLE_NOTE = 4;

// How many seconds this many whole notes last at the project's tempo.
function secondsOf(api: PluginApi, wholeNotes: number): number {
  const tempo = api.services.get<MusicTempoService>('music.tempo').projectTempo();
  return (wholeNotes * BEATS_PER_WHOLE_NOTE * SECONDS_PER_MINUTE) / tempo;
}

// A rest plays nothing, but still takes its time.
function previewStep(api: PluginApi, sound: Sound): PreviewStep {
  const seconds = secondsOf(api, sound.wholeNotes);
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

/** Plays the sounds one after another as a preview on the sound clock and says which is sounding. */
export function useArpeggioPlayer(api: PluginApi) {
  const [soundingIndex, setSoundingIndex] = useState<number | undefined>(undefined);
  // The stop of the preview playing now. Stopping one that ended does nothing.
  const stopPreview = useRef<() => void>(() => undefined);

  const stop = () => {
    stopPreview.current();
  };
  useEffect(() => stop, []);

  const play = (sounds: readonly Sound[]) => {
    stop();
    const steps = sounds.map((sound) => previewStep(api, sound));
    stopPreview.current = api.services
      .get<SoundService>('sound')
      .playPreview(steps, setSoundingIndex);
  };

  return { isPlaying: soundingIndex !== undefined, soundingIndex, play, stop };
}
