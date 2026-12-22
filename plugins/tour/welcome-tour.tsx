import { useId, useRef } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { fillCount, handleSlideKeys, SlideNav, SlidesHeader, useFocusOnOpen } from './slide-parts';
import { TargetRing } from './tour-card';
import type { TourState } from './tour-state';
import type { Box } from './tour-steps';
import { readViewport } from './tour-steps';
import { useTargetBox } from './use-placing';
import { WELCOME_SLIDES } from './welcome-slides';
import type { WelcomeSlide } from './welcome-slides';
import './tour-slides.css';
import './welcome-tour.css';

// The space between the card and the workspace's edges, in CSS pixels.
const EDGE_SPACE = 12;

// The workspace's bottom corner at the start side: under the first blocks, and clear of the stage at the end side.
function cornerOf(workspace: Box | undefined): CSSProperties {
  if (workspace === undefined) return {};
  const { width, height } = readViewport();
  const isRightToLeft = document.documentElement.dir === 'rtl';
  const start = isRightToLeft ? width - workspace.right : workspace.left;
  return {
    insetInlineStart: start + EDGE_SPACE,
    insetBlockEnd: height - workspace.bottom + EDGE_SPACE,
  };
}

// A part that is not drawn now, like the palettes on a phone, gets no ring.
function SlideRing({ target }: { target: string }): ReactNode {
  const box = useTargetBox(target);
  if (box === undefined || box.right <= box.left) return null;
  return <TargetRing box={box} />;
}

// Keyed by slide, so the words rise in. The live region around them stays, so each slide is read out.
function WelcomeWords(props: { api: PluginApi; shown: WelcomeSlide; slide: number }): ReactNode {
  const { api, shown, slide } = props;
  const spoken = api.text.find('slideCountSpoken');
  return (
    <div className="tour-words">
      <p className="tour-only-spoken">{fillCount(spoken, slide + 1, WELCOME_SLIDES.length)}</p>
      <h3>{api.text.find(shown.title)}</h3>
      <p>{api.text.find(shown.text)}</p>
    </div>
  );
}

type WelcomeTourProps = { api: PluginApi; tour: TourState; slide: number };

/** The first visit's short tour: a small card in the workspace's corner, so the blocks and the stage stay in view. Not modal. */
export function WelcomeTour({ api, tour, slide }: WelcomeTourProps): ReactNode {
  const windowRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const workspace = useTargetBox('workspace');
  useFocusOnOpen(windowRef);
  const shown = WELCOME_SLIDES[slide];
  if (shown === undefined) return null;
  const moves = { slide, count: WELCOME_SLIDES.length, goTo: tour.goToSlide, close: tour.close };
  return (
    <>
      {shown.target !== undefined && <SlideRing key={shown.target} target={shown.target} />}
      <div
        ref={windowRef}
        className="tour-slides tour-welcome"
        style={cornerOf(workspace)}
        role="dialog"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={(event) => {
          handleSlideKeys(event, moves);
        }}
      >
        <SlidesHeader api={api} titleId={titleId} close={tour.close} />
        <div aria-live="polite">
          <WelcomeWords key={slide} api={api} shown={shown} slide={slide} />
        </div>
        <SlideNav api={api} {...moves} />
      </div>
    </>
  );
}
