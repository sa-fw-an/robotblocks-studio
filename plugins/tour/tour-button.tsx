import { useRef, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import type { PieceProps } from '@rbs/plugin-api';
import { TourCard } from './tour-card';
import { findTour } from './tour-state';

// A small compass, drawn with the text colour like the toolbar's other icons.
function TourIcon(): ReactNode {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
      <path d="M15.5 8.5 13.5 13.5 8.5 15.5 10.5 10.5Z" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

/** The toolbar piece: a button that starts the tour, and the tour itself while it shows (09 §11.3). */
export function TourButton({ api }: PieceProps): ReactNode {
  const tour = findTour(api);
  const steps = useSyncExternalStore(tour.subscribe, tour.read);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const label = api.text.find('start');
  // Focus goes back to the button: what had it before may be gone, like the welcome's buttons.
  function end(): void {
    tour.stop();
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
        onClick={tour.start}
      >
        <TourIcon />
      </button>
      {steps !== undefined && <TourCard api={api} steps={steps} end={end} />}
    </>
  );
}
