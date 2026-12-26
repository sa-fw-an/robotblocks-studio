import { useEffect, useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';

const COUNT_FROM = 3;
const COUNT_MILLISECONDS = 1000;

/** The count before the song: 3, 2, 1, then Play. */
export type CountIn = {
  // Undefined while nobody counts.
  count: number | undefined;
  // The count ended, but no stack starts on Play.
  hasNoPlay: boolean;
  start: () => void;
  cancel: () => void;
};

/** Counts the singers in, then presses Play. Anyone who presses Play first ends the count. */
export function useCountIn(api: PluginApi): CountIn {
  const [count, setCount] = useState<number>();
  const [hasNoPlay, setHasNoPlay] = useState(false);
  const isStopped = api.engine.status() === 'stopped';
  useEffect(() => {
    if (count === undefined) return;
    if (!isStopped) {
      setCount(undefined);
      return;
    }
    // A page timer is fine here: it counts before the program runs.
    const timer = setTimeout(() => {
      if (count > 1) {
        setCount(count - 1);
        return;
      }
      setCount(undefined);
      void api.tools.play().then((didPlay) => {
        setHasNoPlay(!didPlay);
      });
    }, COUNT_MILLISECONDS);
    return () => {
      clearTimeout(timer);
    };
  }, [api, count, isStopped]);
  return {
    count,
    hasNoPlay: hasNoPlay && isStopped,
    start: () => {
      setHasNoPlay(false);
      setCount(COUNT_FROM);
    },
    cancel: () => {
      setCount(undefined);
    },
  };
}
