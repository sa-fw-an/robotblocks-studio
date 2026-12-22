import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { SlidePicture } from './pictures/slide-picture';
import { fillCount, handleSlideKeys, SlideNav, SlidesHeader, useFocusOnOpen } from './slide-parts';
import { listSlides, listSlideSteps } from './slides';
import type { Slide } from './slides';
import { readStageLook } from './stage-look';
import { listShownSteps, readViewport } from './tour-steps';
import type { TourState } from './tour-state';
import './tour-slides.css';

type SlidesProps = { api: PluginApi; tour: TourState; slide: number; close: () => void };

type MotionProps = { isNew: boolean; isOpening: boolean };

// The motion classes are kept from the first draw, so marking the slide as seen doesn't cut its drawing short.
function useFirstClasses(motion: MotionProps, base: string): string {
  const [classes] = useState(() =>
    [base, motion.isNew ? 'is-new' : '', motion.isOpening ? 'is-opening' : ''].join(' ').trim(),
  );
  return classes;
}

// Keyed by slide, so each picture mounts fresh, follows the words in and draws itself the first time.
// With the turtle plugin off, the turtle's slide has no picture.
function SlidePictureView(props: MotionProps & { api: PluginApi; slide: Slide }): ReactNode {
  const className = useFirstClasses(props, 'tour-picture');
  const look = readStageLook(props.api);
  if (props.slide.picture === 'turtle' && look.turtlePicture === undefined) return null;
  const find = (key: string) => props.api.text.find(key);
  return (
    <div className={className}>
      <SlidePicture name={props.slide.picture} parts={{ find, look }} />
    </div>
  );
}

// Keyed by slide, so the words rise in. The live region around them stays, so each slide is read out.
function SlideWords(
  props: MotionProps & { api: PluginApi; slide: Slide; number: number; count: number },
): ReactNode {
  const { api, slide } = props;
  const className = useFirstClasses(props, 'tour-words');
  return (
    <div className={className}>
      <p className="tour-only-spoken">
        {fillCount(api.text.find('slideCountSpoken'), props.number, props.count)}
      </p>
      <h3>{api.text.find(`slides.${slide.name}.title`)}</h3>
      <p>{api.text.find(`slides.${slide.name}.text`)}</p>
    </div>
  );
}

// "Show me" shows only when the part it points at can be seen now, so a phone may not offer it.
function ShowMeButton({
  api,
  tour,
  slide,
}: {
  api: PluginApi;
  tour: TourState;
  slide: Slide;
}): ReactNode {
  const steps = listSlideSteps(slide);
  if (listShownSteps(steps, readViewport()).length === 0) return null;
  return (
    <button
      type="button"
      onClick={() => {
        tour.pointAt(steps);
      }}
    >
      {api.text.find(slide.isShowAround === true ? 'showAround' : 'showMe')}
    </button>
  );
}

// Which slides have shown, so a picture draws itself in only the first time. Kept until the tour closes.
function useSeenSlides(slide: number): { isNew: boolean; isOpening: boolean } {
  const [seen, setSeen] = useState<ReadonlySet<number>>(() => new Set());
  const [openedOn] = useState(slide);
  useEffect(() => {
    setSeen((before) => (before.has(slide) ? before : new Set([...before, slide])));
  }, [slide]);
  const isNew = !seen.has(slide);
  return { isNew, isOpening: isNew && slide === openedOn };
}

/** All the "Take a tour" slides, one at a time, with a picture, words, arrows and a count. Not modal. */
export function TourSlides(props: SlidesProps): ReactNode {
  const { api, tour, slide, close } = props;
  const windowRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  // Chosen once, so the count stays the same all the way through.
  const [slides] = useState(() => listSlides(api.server.connection().kind !== 'off'));
  const current = slides[slide] ?? slides[0];
  const motion = useSeenSlides(slide);
  useFocusOnOpen(windowRef);
  if (current === undefined) return null;
  return (
    <div
      ref={windowRef}
      className="tour-slides"
      role="dialog"
      aria-labelledby={titleId}
      tabIndex={-1}
      onKeyDown={(event) => {
        handleSlideKeys(event, { slide, count: slides.length, goTo: tour.goToSlide, close });
      }}
    >
      <SlidesHeader api={api} titleId={titleId} close={close} />
      <SlidePictureView key={`picture-${slide}`} api={api} slide={current} {...motion} />
      <div aria-live="polite">
        <SlideWords
          key={slide}
          api={api}
          slide={current}
          number={slide + 1}
          count={slides.length}
          {...motion}
        />
      </div>
      <SlideNav api={api} slide={slide} count={slides.length} goTo={tour.goToSlide} close={close} />
      <div className="tour-footer">
        <ShowMeButton api={api} tour={tour} slide={current} />
      </div>
    </div>
  );
}
