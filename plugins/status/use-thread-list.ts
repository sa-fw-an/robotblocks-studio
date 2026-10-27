import { useEffect, useState } from 'react';
import type { PluginApi, ThreadStatus } from '@rbs/plugin-api';

// v3 redraws its status table at most once a screen frame; a few times a second is plenty to read.
const REFRESH_MILLISECONDS = 250;

/** The running threads and their status fields, read again a few times a second on a page timer (11 §6.1). */
export function useThreadList(api: PluginApi): ThreadStatus[] {
  const [threads, setThreads] = useState(() => api.engine.listThreads());
  useEffect(() => {
    const timer = setInterval(() => {
      setThreads(api.engine.listThreads());
    }, REFRESH_MILLISECONDS);
    return () => {
      clearInterval(timer);
    };
  }, [api]);
  return threads;
}
