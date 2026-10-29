import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode, RefObject } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { openAtStartSetting } from './open-at-start';
import { SlidePicture } from './pictures/slide-picture';
import { listSlideSteps, SLIDES } from './slides';
import type { Slide } from './slides';
import { listShownSteps } from './tour-steps';
import type { TourState } from './tour-state';
import './tour-slides.css';

type SlidesProps = { api: PluginApi; tour: TourState; slide: number; close: () => void };

function fillCount(words: string, number: number): string {
  return words.replace('{number}', String(number)).replace('{count}', String(SLIDES.length));
}

// Drawn pointing right for Next and left for Previous; right to left mirrors both in the CSS.
function ArrowIcon({ path }: { path: string }): ReactNode {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none">
      <path d={path} stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

const NEXT_ARROW = 'M9 5l7 7-7 7';
const PREVIOUS_ARROW = 'M15 5l-7 7 7 7';

function CloseIcon(): ReactNode {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none">
      <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

type MotionProps = { isNew: boolean; isOpening: boolean };

// The motion classes are kept from the first draw, so marking the slide as seen doesn't cut its drawing short.
function useFirstClasses(motion: MotionProps, base: string): string {
  const [classes] = useState(() =>
    [base, motion.isNew ? 'is-new' : '', motion.isOpening ? 'is-opening' : ''].join(' ').trim(),
  );
  return classes;
}

// Keyed by slide, so each picture mounts fresh, follows the words in and draws itself the first time.
function SlidePictureView(props: MotionProps & { api: PluginApi; slide: Slide }): ReactNode {
  const className = useFirstClasses(props, 'tour-picture');
  return (
    <div className={className}>
      <SlidePicture name={props.slide.picture} find={(key) => props.api.text.find(key)} />
    </div>
  );
}

// Keyed by slide, so the words rise in. The live region around them stays, so each slide is read out (09 §13.1).
function SlideWords(
  props: MotionProps & { api: PluginApi; slide: Slide; number: number },
): ReactNode {
  const { api, slide } = props;
  const className = useFirstClasses(props, 'tour-words');
  return (
    <div className={className}>
      <p className="tour-only-spoken">
        {fillCount(api.text.find('slideCountSpoken'), props.number)}
      </p>
      <h3>{api.text.find(`slides.${slide.name}.title`)}</h3>
      <p>{api.text.find(`slides.${slide.name}.text`)}</p>
    </div>
  );
}

function Dots({ slide }: { slide: number }): ReactNode {
  return (
    <div className="tour-dots" aria-hidden="true">
      {SLIDES.map((each, index) => (
        <span key={each.name} className={index === slide ? 'tour-dot is-current' : 'tour-dot'} />
      ))}
    </div>
  );
}

type NavProps = {
  api: PluginApi;
  slide: number;
  goTo: (slide: number) => void;
  finish: () => void;
};

// One button stays Next, then Finish, so focus never jumps. Previous is off on the first slide.
function SlideNav({ api, slide, goTo, finish }: NavProps): ReactNode {
  const nextRef = useRef<HTMLButtonElement>(null);
  const isLast = slide === SLIDES.length - 1;
  function goBack(): void {
    goTo(slide - 1);
    if (slide === 1) nextRef.current?.focus();
  }
  return (
    <div className="tour-nav">
      <button
        type="button"
        className="tour-icon-button tour-arrow"
        aria-label={api.text.find('previousSlide')}
        disabled={slide === 0}
        onClick={goBack}
      >
        <ArrowIcon path={PREVIOUS_ARROW} />
      </button>
      <span className="tour-count" aria-hidden="true">
        {fillCount(api.text.find('slideCount'), slide + 1)}
      </span>
      <Dots slide={slide} />
      <button
        ref={nextRef}
        type="button"
        className={isLast ? 'is-main' : 'tour-icon-button tour-arrow is-main'}
        aria-label={isLast ? undefined : api.text.find('nextSlide')}
        onClick={
          isLast
            ? finish
            : () => {
                goTo(slide + 1);
              }
        }
      >
        {isLast ? api.text.find('finish') : <ArrowIcon path={NEXT_ARROW} />}
      </button>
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
  const viewport = { width: window.innerWidth, height: window.innerHeight };
  if (listShownSteps(steps, viewport).length === 0) return null;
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

function DontShowAgain({ api }: { api: PluginApi }): ReactNode {
  const [isChecked, setChecked] = useState(() => !api.settings.read(openAtStartSetting));
  return (
    <label>
      <input
        type="checkbox"
        checked={isChecked}
        onChange={(event) => {
          setChecked(event.target.checked);
          api.settings.change(openAtStartSetting, !event.target.checked);
        }}
      />
      {api.text.find('dontShowAgain')}
    </label>
  );
}

// The arrow keys follow the reading direction; Escape closes the tour only and must not also stop the program (09 §7.1).
function handleKeys(event: KeyboardEvent, props: SlidesProps): void {
  const forward = document.documentElement.dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
  const backward = forward === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft';
  if (event.key === 'Escape') props.close();
  else if (event.key === forward && props.slide < SLIDES.length - 1)
    props.tour.goToSlide(props.slide + 1);
  else if (event.key === backward && props.slide > 0) props.tour.goToSlide(props.slide - 1);
  else return;
  event.preventDefault();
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

function useFocusOnOpen(windowRef: RefObject<HTMLDivElement | null>): void {
  useEffect(() => {
    windowRef.current?.focus();
  }, [windowRef]);
}

function SlidesHeader(props: { api: PluginApi; titleId: string; close: () => void }): ReactNode {
  return (
    <div className="tour-slides-header">
      <h2 id={props.titleId}>{props.api.text.find('slidesTitle')}</h2>
      <button
        type="button"
        className="tour-icon-button"
        aria-label={props.api.text.find('close')}
        onClick={props.close}
      >
        <CloseIcon />
      </button>
    </div>
  );
}

/** The welcome tour: v3's "Take a tour" slides, one at a time, with a picture, words, arrows and a count. Not modal. */
export function TourSlides(props: SlidesProps): ReactNode {
  const { api, tour, slide, close } = props;
  const windowRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const current = SLIDES[slide] ?? SLIDES[0];
  const motion = useSeenSlides(slide);
  useFocusOnOpen(windowRef);
  function finish(): void {
    api.settings.change(openAtStartSetting, false);
    close();
  }
  if (current === undefined) return null;
  return (
    <div
      ref={windowRef}
      className="tour-slides"
      role="dialog"
      aria-labelledby={titleId}
      tabIndex={-1}
      onKeyDown={(event) => {
        handleKeys(event, props);
      }}
    >
      <SlidesHeader api={api} titleId={titleId} close={close} />
      <SlidePictureView key={`picture-${slide}`} api={api} slide={current} {...motion} />
      <div aria-live="polite">
        <SlideWords key={slide} api={api} slide={current} number={slide + 1} {...motion} />
      </div>
      <SlideNav api={api} slide={slide} goTo={tour.goToSlide} finish={finish} />
      <div className="tour-footer">
        <DontShowAgain api={api} />
        <ShowMeButton api={api} tour={tour} slide={current} />
      </div>
    </div>
  );
}
