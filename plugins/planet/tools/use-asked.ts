import { useEffect, useState, useSyncExternalStore } from 'react';
import { NO_ANSWER } from '../planet-request';
import type { Answer } from '../planet-request';
import { useServerBack } from './use-found';
import type { Planet } from './use-planet';

/** What the server answered, or null while it is asked, how to ask again, and how to put a newer value in its place. */
export type Asked<Value> = {
  answer: Answer<Value> | null;
  tryAgain: () => void;
  change: (value: Value) => void;
};

// Asked again after a change here, a server that went away takes nothing off the page.
function newer<Value>(now: Answer<Value> | null, next: Answer<Value>): Answer<Value> {
  if (!next.isOk && next.problem === NO_ANSWER && now?.isOk === true) return now;
  return next;
}

/** Asks the server for the playlists or the projects of a list as it shows, and again when a playlist changed here, `name` is
 * another, or the server comes back after a failed ask. */
export function useAsked<Value>(
  planet: Planet,
  name: string,
  ask: () => Promise<Answer<Value>>,
): Asked<Value> {
  const [answer, setAnswer] = useState<Answer<Value> | null>(null);
  const [tries, setTries] = useState(0);
  const { subscribe, readPlaylistChanges } = planet.state;
  const changes = useSyncExternalStore(subscribe, readPlaylistChanges);
  useEffect(() => {
    let isShown = true;
    void ask().then((next) => {
      if (isShown) setAnswer((now) => newer(now, next));
    });
    return () => {
      isShown = false;
    };
    // `ask` is a new function on every draw; its name says everything that changes the answer.
  }, [name, changes, tries]);
  const tryAgain = () => {
    setAnswer(null);
    setTries((count) => count + 1);
  };
  useServerBack(planet, answer?.isOk === false, tryAgain);
  return {
    answer,
    tryAgain,
    change: (value) => {
      setAnswer({ isOk: true, value });
    },
  };
}
