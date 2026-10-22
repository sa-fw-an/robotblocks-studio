import type { PluginApi } from '@rbs/plugin-api';
import { listShownSteps, TOUR_STEPS } from './tour-steps';
import type { TourStep } from './tour-steps';

/** The tour now: the steps it shows, or undefined while it is not showing. The toolbar button and the welcome both start it. */
export type TourState = {
  read: () => readonly TourStep[] | undefined;
  /** Calls `listener` after every change. Gives back a function that stops listening. */
  subscribe: (listener: () => void) => () => void;
  /** Starts the tour with the steps whose targets can be seen now. With none, or while it shows, nothing happens. */
  start: () => void;
  stop: () => void;
};

// A piece's view gets only the plugin's `api`, so each start's state is found by it (09 §3.1).
const tours = new WeakMap<PluginApi, TourState>();

function makeTourState(): TourState {
  let steps: readonly TourStep[] | undefined;
  const listeners = new Set<() => void>();
  function change(next: readonly TourStep[] | undefined): void {
    steps = next;
    for (const listener of listeners) listener();
  }
  return {
    read: () => steps,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    // Worked out once, as the tour starts, so the step count stays the same all the way through.
    start: () => {
      if (steps !== undefined) return;
      const viewport = { width: window.innerWidth, height: window.innerHeight };
      const shown = listShownSteps(TOUR_STEPS, viewport);
      if (shown.length > 0) change(shown);
    },
    stop: () => {
      change(undefined);
    },
  };
}

/** Makes this start's tour state. Call it once, in `start`. */
export function startTourState(api: PluginApi): TourState {
  const tour = makeTourState();
  tours.set(api, tour);
  return tour;
}

export function findTour(api: PluginApi): TourState {
  const tour = tours.get(api);
  if (tour === undefined) throw new Error('The tour plugin has not started');
  return tour;
}
