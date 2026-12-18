import { useEffect, useState } from 'react';
import { isPlainObject } from '@rbs/plugin-api';
import type { BlockId, PluginApi, RunState } from '@rbs/plugin-api';

/** Whether a run is going, and the block it paused at, when a block paused it. */
export type RunNow = { status: RunState; pausedAt: BlockId | undefined };

const STATUS_AFTER: Record<string, RunState> = {
  'run.started': 'running',
  'run.resumed': 'running',
  'run.stopped': 'stopped',
  'run.finished': 'stopped',
};

/** Follows the run's messages, so the tool's bar can show Stop, Continue and Step at the right times. */
export function useRunState(api: PluginApi): RunNow {
  const [now, setNow] = useState<RunNow>(() => ({
    status: api.engine.status(),
    pausedAt: undefined,
  }));
  useEffect(() => {
    const stops = Object.entries(STATUS_AFTER).map(([name, status]) =>
      api.messages.on(name, () => {
        setNow({ status, pausedAt: undefined });
      }),
    );
    stops.push(
      api.messages.on('run.paused', ({ data }) => {
        const block =
          isPlainObject(data) && typeof data.block === 'string' ? data.block : undefined;
        setNow({ status: 'paused', pausedAt: block });
      }),
    );
    return () => {
      for (const stop of stops) stop();
    };
  }, [api]);
  return now;
}
