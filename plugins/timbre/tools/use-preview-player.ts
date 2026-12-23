import { useEffect, useRef, useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { SoundService } from '../../sound/services';
import { listPreviewSteps, solOn } from '../preview-steps';
import type { PreviewedTimbre } from '../preview-steps';
import { registerDesigns } from '../register-designs';

/** Plays one sol on the timbre's instrument now, as its blocks design it at this moment. */
export function playSol(api: PluginApi, instrument: string): void {
  // After a plugin switch nothing has changed yet, so the instrument may not be added.
  registerDesigns(api);
  api.services.get<SoundService>('sound').playNow(solOn(instrument));
}

/** Plays the notes inside the timbre block on its instrument, until they end or `stop`. */
export function usePreviewPlayer(api: PluginApi) {
  const [isPlaying, setIsPlaying] = useState(false);
  const stopPreview = useRef<() => void>(() => undefined);
  const stop = () => {
    stopPreview.current();
  };
  useEffect(() => stop, []);

  const play = async (timbre: PreviewedTimbre) => {
    stop();
    const preview = { isStopped: false };
    stopPreview.current = () => {
      preview.isStopped = true;
      setIsPlaying(false);
    };
    setIsPlaying(true);
    registerDesigns(api);
    const steps = await listPreviewSteps(api, timbre);
    // Stop, or closing the tool, may come while the notes are being found.
    if (preview.isStopped) return;
    stopPreview.current = api.services.get<SoundService>('sound').playPreview(steps, (step) => {
      setIsPlaying(step !== undefined);
    });
  };
  return { isPlaying, play, stop };
}
