import { useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { useFocusReturn } from '@rbs/plugin-api';
import type { PieceProps, PluginApi } from '@rbs/plugin-api';
import { TourCard } from './tour-card';
import { TourSlides } from './tour-slides';
import { WelcomeTour } from './welcome-tour';
import { findTour } from './tour-state';
import type { TourState } from './tour-state';

type ShownView = Exclude<ReturnType<TourState['read']>, { kind: 'closed' }>;

// Focus goes back to what had it when the tour opened, like the Help button, once the tour closes.
function OpenTour({ api, tour, view }: { api: PluginApi; tour: TourState; view: ShownView }) {
  useFocusReturn();
  if (view.kind === 'welcome') {
    return <WelcomeTour api={api} tour={tour} slide={view.slide} />;
  }
  if (view.kind === 'slides') {
    return (
      <TourSlides
        api={api}
        tour={tour}
        slides={view.slides}
        slide={view.slide}
        close={tour.close}
      />
    );
  }
  return <TourCard api={api} steps={view.steps} end={tour.backToSlides} />;
}

/** The Help menu piece's view: the tour while it shows. The base draws the piece's menu item, which calls `openTour`. */
export function TourView({ api }: PieceProps): ReactNode {
  const tour = findTour(api);
  const view = useSyncExternalStore(tour.subscribe, tour.read);
  if (view.kind === 'closed') return null;
  return <OpenTour api={api} tour={tour} view={view} />;
}
