import type { PluginApi } from '@rbs/plugin-api';
import { listShownSteps } from './tour-steps';
import type { TourStep } from './tour-steps';

/** What the tour shows now: nothing, the slides at one slide, or pointer steps that go back to that slide. */
type TourView =
  | { kind: 'closed' }
  | { kind: 'slides'; slide: number }
  | { kind: 'pointer'; steps: readonly TourStep[]; backToSlide: number };

/** The tour now. The toolbar button, Settings and the welcome open its slides; a slide's "Show me" starts pointer steps. */
export type TourState = {
  read: () => TourView;
  /** Calls `listener` after every change. Gives back a function that stops listening. */
  subscribe: (listener: () => void) => () => void;
  /** Opens the slides at the first one. While the tour shows, nothing happens. */
  openSlides: () => void;
  goToSlide: (slide: number) => void;
  /** Points at each step whose target can be seen now, then comes back to this slide. With none, nothing happens. */
  pointAt: (steps: readonly TourStep[]) => void;
  /** Ends the pointer steps and shows the slide they started from again. */
  backToSlides: () => void;
  close: () => void;
};

const CLOSED: TourView = { kind: 'closed' };

// A piece's view gets only the plugin's `api`, so each start's state is found by it (09 §3.1).
const tours = new WeakMap<PluginApi, TourState>();

function makeTourState(): TourState {
  let view: TourView = CLOSED;
  const listeners = new Set<() => void>();
  function change(next: TourView): void {
    view = next;
    for (const listener of listeners) listener();
  }
  return {
    read: () => view,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    openSlides: () => {
      if (view.kind === 'closed') change({ kind: 'slides', slide: 0 });
    },
    goToSlide: (slide) => {
      if (view.kind === 'slides') change({ kind: 'slides', slide });
    },
    // Worked out once, as the steps start, so the step count stays the same all the way through.
    pointAt: (steps) => {
      if (view.kind !== 'slides') return;
      const viewport = { width: window.innerWidth, height: window.innerHeight };
      const shown = listShownSteps(steps, viewport);
      if (shown.length > 0) change({ kind: 'pointer', steps: shown, backToSlide: view.slide });
    },
    backToSlides: () => {
      if (view.kind === 'pointer') change({ kind: 'slides', slide: view.backToSlide });
    },
    close: () => {
      change(CLOSED);
    },
  };
}

/** Makes this start's tour state. Call it once, in `start`. */
export function startTourState(api: PluginApi): TourState {
  const tour = makeTourState();
  tours.set(api, tour);
  return tour;
}

/** Opens the tour's slides: the toolbar button, its More item and Settings › Project all do this (09 §11.3). */
export function openTour(api: PluginApi): void {
  findTour(api).openSlides();
}

export function findTour(api: PluginApi): TourState {
  const tour = tours.get(api);
  if (tour === undefined) throw new Error('The tour plugin has not started');
  return tour;
}
