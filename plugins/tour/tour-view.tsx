import { useEffect, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { useFocusReturn } from '@rbs/plugin-api';
import type { PieceProps, PluginApi } from '@rbs/plugin-api';
import { openAtStartOnce } from './open-at-start';
import { TourCard } from './tour-card';
import { TourSlides } from './tour-slides';
import { findTour } from './tour-state';
import type { TourState } from './tour-state';

type ShownView = Exclude<ReturnType<TourState['read']>, { kind: 'closed' }>;

// Focus goes back to what had it when the tour opened, like the tour's toolbar button, once the tour closes.
function OpenTour({ api, tour, view }: { api: PluginApi; tour: TourState; view: ShownView }) {
  useFocusReturn();
  if (view.kind === 'slides') {
    return <TourSlides api={api} tour={tour} slide={view.slide} close={tour.close} />;
  }
  return <TourCard api={api} steps={view.steps} end={tour.backToSlides} />;
}

/** The toolbar piece's view: the tour while it shows. The base draws the piece's button, which calls `openTour` (09 §11.3). */
export function TourView({ api }: PieceProps): ReactNode {
  const tour = findTour(api);
  const view = useSyncExternalStore(tour.subscribe, tour.read);
  useEffect(() => {
    openAtStartOnce(api, tour);
  }, [api, tour]);
  if (view.kind === 'closed') return null;
  return <OpenTour api={api} tour={tour} view={view} />;
}
