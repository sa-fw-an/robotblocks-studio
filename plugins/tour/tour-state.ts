import type { PluginApi } from '@rbs/plugin-api';
import { listShownSteps, readViewport } from './tour-steps';
import type { TourStep } from './tour-steps';

/** What the tour shows now: nothing, the short welcome at one slide, all the slides at one slide, or pointer steps that go back to that slide. */
type TourView =
  | { kind: 'closed' }
  | { kind: 'welcome'; slide: number }
  | { kind: 'slides'; slide: number }
  | { kind: 'pointer'; steps: readonly TourStep[]; backToSlide: number };

/** The tour now. The first visit opens its short welcome, and the toolbar button and Help all its slides; a slide's "Show me" starts pointer steps. */
export type TourState = {
  read: () => TourView;
  /** Calls `listener` after every change. Gives back a function that stops listening. */
  subscribe: (listener: () => void) => () => void;
  /** Opens the short welcome of the first visit. */
  openWelcome: () => void;
  /** Opens all the slides at the first one, also in place of the welcome. While they show, nothing happens. */
  openSlides: () => void;
  goToSlide: (slide: number) => void;
  /** Points at each step whose target can be seen now, then comes back to this slide. With none, nothing happens. */
  pointAt: (steps: readonly TourStep[]) => void;
  /** Ends the pointer steps and shows the slide they started from again. */
  backToSlides: () => void;
  close: () => void;
};

const CLOSED: TourView = { kind: 'closed' };

// A piece's view gets only the plugin's `api`, so each start's state is found by it.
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
    openWelcome: () => {
      change({ kind: 'welcome', slide: 0 });
    },
    openSlides: () => {
      if (view.kind === 'closed' || view.kind === 'welcome') change({ kind: 'slides', slide: 0 });
    },
    goToSlide: (slide) => {
      if (view.kind === 'slides' || view.kind === 'welcome') change({ kind: view.kind, slide });
    },
    // Worked out once, as the steps start, so the step count stays the same all the way through.
    pointAt: (steps) => {
      if (view.kind !== 'slides') return;
      const shown = listShownSteps(steps, readViewport());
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

/** Opens all the tour's slides: the toolbar button, its More item and the Help menu's item do this. */
export function openTour(api: PluginApi): void {
  findTour(api).openSlides();
}

export function findTour(api: PluginApi): TourState {
  const tour = tours.get(api);
  if (tour === undefined) throw new Error('The tour plugin has not started');
  return tour;
}
