import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { PieceProps } from '@rbs/plugin-api';
import { openAtStartOnce } from './open-at-start';
import { TourCard } from './tour-card';
import { TourSlides } from './tour-slides';
import { findTour, openTour } from './tour-state';

/** The toolbar piece: a button that opens the welcome tour, and the tour itself while it shows (09 §11.3). */
export function TourButton({ api }: PieceProps): ReactNode {
  const tour = findTour(api);
  const view = useSyncExternalStore(tour.subscribe, tour.read);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const label = api.text.find('start');
  useEffect(() => {
    openAtStartOnce(api, tour);
  }, [api, tour]);
  // Focus goes back to the button: what had it before may be gone, like the welcome's buttons.
  function close(): void {
    tour.close();
    buttonRef.current?.focus();
  }
  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="rbs-icon-button"
        aria-label={label}
        data-tip={label}
        onClick={() => {
          openTour(api);
        }}
      >
        <Icon name="compass" />
      </button>
      {view.kind === 'slides' && (
        <TourSlides api={api} tour={tour} slide={view.slide} close={close} />
      )}
      {view.kind === 'pointer' && <TourCard api={api} steps={view.steps} end={tour.backToSlides} />}
    </>
  );
}
