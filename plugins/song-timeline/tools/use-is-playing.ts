import type { PluginApi } from '@rbs/plugin-api';
import { useEffect, useState } from 'react';

/** Whether the program plays now, a paused one included, so Play can turn into Stop. */
export function useIsPlaying(api: PluginApi): boolean {
  const [isPlaying, setIsPlaying] = useState(() => api.engine.status() !== 'stopped');
  useEffect(() => {
    const read = () => {
      setIsPlaying(api.engine.status() !== 'stopped');
    };
    const stops = ['run.started', 'run.stopped', 'run.finished'].map((name) =>
      api.messages.on(name, read),
    );
    return () => {
      for (const stop of stops) stop();
    };
  }, [api]);
  return isPlaying;
}
