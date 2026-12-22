import { useEffect, useRef } from 'react';
import type { KeyboardEvent, ReactNode, RefObject } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';

/** Where the open slides are, and how to move: the short welcome and all the slides share this. */
type SlideMoves = {
  slide: number;
  count: number;
  goTo: (slide: number) => void;
  close: () => void;
};

/** Fills a slide's number and the number of slides into words like `{number}/{count}`. */
export function fillCount(words: string, number: number, count: number): string {
  return words.replace('{number}', String(number)).replace('{count}', String(count));
}

/** The arrow keys follow the reading direction; Escape closes the tour only and must not also stop the program. */
export function handleSlideKeys(event: KeyboardEvent, moves: SlideMoves): void {
  const { slide, count, goTo, close } = moves;
  const forward = document.documentElement.dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
  const backward = forward === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft';
  if (event.key === 'Escape') close();
  else if (event.key === forward && slide < count - 1) goTo(slide + 1);
  else if (event.key === backward && slide > 0) goTo(slide - 1);
  else return;
  event.preventDefault();
}

/** Gives the tour's window the focus as it opens. */
export function useFocusOnOpen(windowRef: RefObject<HTMLDivElement | null>): void {
  useEffect(() => {
    windowRef.current?.focus();
  }, [windowRef]);
}

/** The window's name and its close button. */
export function SlidesHeader(props: {
  api: PluginApi;
  titleId: string;
  close: () => void;
}): ReactNode {
  return (
    <div className="tour-slides-header">
      <h2 id={props.titleId}>{props.api.text.find('slidesTitle')}</h2>
      <button
        type="button"
        className="tour-icon-button"
        aria-label={props.api.text.find('close')}
        onClick={props.close}
      >
        <Icon name="close" />
      </button>
    </div>
  );
}

function Dots({ slide, count }: { slide: number; count: number }): ReactNode {
  return (
    <div className="tour-dots" aria-hidden="true">
      {Array.from({ length: count }, (_dot, index) => (
        <span key={index} className={index === slide ? 'tour-dot is-current' : 'tour-dot'} />
      ))}
    </div>
  );
}

/** Previous, the count, the dots and Next. One button stays Next, then Finish, so focus never jumps. */
export function SlideNav(props: SlideMoves & { api: PluginApi }): ReactNode {
  const { api, slide, count, goTo } = props;
  const nextRef = useRef<HTMLButtonElement>(null);
  const isLast = slide === count - 1;
  function goBack(): void {
    goTo(slide - 1);
    // Previous is off on the first slide, so the focus moves on to Next.
    if (slide === 1) nextRef.current?.focus();
  }
  function goNext(): void {
    if (isLast) props.close();
    else goTo(slide + 1);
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
        <Icon name="previous" />
      </button>
      <span className="tour-count" aria-hidden="true">
        {fillCount(api.text.find('slideCount'), slide + 1, count)}
      </span>
      <Dots slide={slide} count={count} />
      <button
        ref={nextRef}
        type="button"
        className={isLast ? 'is-main' : 'tour-icon-button tour-arrow is-main'}
        aria-label={isLast ? undefined : api.text.find('nextSlide')}
        onClick={goNext}
      >
        {isLast ? api.text.find('finish') : <Icon name="next" />}
      </button>
    </div>
  );
}
