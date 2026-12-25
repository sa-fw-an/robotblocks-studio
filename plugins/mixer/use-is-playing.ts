import { useEffect, useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';

const RUN_CHANGES = ['run.started', 'run.stopped', 'run.finished'];

/** Whether the program plays now, a paused one included, so Play can turn into Stop. */
export function useIsPlaying(api: PluginApi): boolean {
  const [isPlaying, setIsPlaying] = useState(() => api.engine.status() !== 'stopped');
  useEffect(() => {
    const stops = RUN_CHANGES.map((message) =>
      api.messages.on(message, () => {
        setIsPlaying(message === 'run.started');
      }),
    );
    return () => {
      for (const stop of stops) stop();
    };
  }, [api]);
  return isPlaying;
}
