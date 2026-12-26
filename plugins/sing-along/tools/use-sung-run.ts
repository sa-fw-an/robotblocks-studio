import { useEffect, useState, useSyncExternalStore } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { readSungRun, watchSungRun } from '../sung-run';
import type { SungRun } from '../sung-run';

/** The live run, and draws the view again after each change of it. */
export function useSungRun(api: PluginApi): SungRun {
  useSyncExternalStore(
    (listener) => watchSungRun(api, listener),
    () => readSungRun(api).changes,
  );
  return readSungRun(api);
}

// Often enough to change lines and count seconds. The light on a syllable doesn't wait for it.
const TIMES_A_SECOND = 5;

function runTimeNow(api: PluginApi): number {
  const now = api.time.now() - api.time.toClockTime(0);
  return Math.floor(now * TIMES_A_SECOND) / TIMES_A_SECOND;
}

/** The run time now, a few times a second while the program runs. It stands still while paused, and is 0 when stopped. */
export function useRunTime(api: PluginApi): number {
  const [now, setNow] = useState(0);
  const status = api.engine.status();
  useEffect(() => {
    if (status === 'stopped') setNow(0);
    if (status !== 'running') return;
    let frame = 0;
    const showFrame = () => {
      setNow(runTimeNow(api));
      frame = requestAnimationFrame(showFrame);
    };
    showFrame();
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [api, status]);
  return now;
}
