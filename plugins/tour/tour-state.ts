import { offeredFeatures } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import { listSlides } from './slides';
import type { Slide } from './slides';
import { listShownSteps, readViewport } from './tour-steps';
import type { TourStep } from './tour-steps';

/** All the slides, at one of them. The list is chosen as they open, so the count stays the same all the way through. */
type SlidesView = { kind: 'slides'; slides: readonly Slide[]; slide: number };

/** What the tour shows now: nothing, the short welcome at one slide, all the slides at one slide, or pointer steps that go back to that slide. */
type TourView =
  | { kind: 'closed' }
  | { kind: 'welcome'; slide: number }
  | SlidesView
  | { kind: 'pointer'; steps: readonly TourStep[]; backTo: SlidesView };

/** The tour now. The first visit opens its short welcome, and Help's item all its slides; a slide's "Show me" starts pointer steps. */
export type TourState = {
  read: () => TourView;
  /** Calls `listener` after every change. Gives back a function that stops listening. */
  subscribe: (listener: () => void) => () => void;
  /** Opens the short welcome of the first visit. */
  openWelcome: () => void;
  /** Opens these slides at the first one, also in place of the welcome. While they show, nothing happens. */
  openSlides: (slides: readonly Slide[]) => void;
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
    openSlides: (slides) => {
      if (view.kind === 'slides' || view.kind === 'pointer') return;
      change({ kind: 'slides', slides, slide: 0 });
    },
    goToSlide: (slide) => {
      if (view.kind === 'slides' || view.kind === 'welcome') change({ ...view, slide });
    },
    // Worked out once, as the steps start, so the step count stays the same all the way through.
    pointAt: (steps) => {
      if (view.kind !== 'slides') return;
      const shown = listShownSteps(steps, readViewport());
      if (shown.length > 0) change({ kind: 'pointer', steps: shown, backTo: view });
    },
    backToSlides: () => {
      if (view.kind === 'pointer') change(view.backTo);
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

/** Opens all the tour's slides: the Help menu's item does this. */
export function openTour(api: PluginApi): void {
  findTour(api).openSlides(listSlides(offeredFeatures(api.server.connection())));
}

export function findTour(api: PluginApi): TourState {
  const tour = tours.get(api);
  if (tour === undefined) throw new Error('The tour plugin has not started');
  return tour;
}
