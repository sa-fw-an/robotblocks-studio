import { useEffect, useId, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { Box, TourStep } from './tour-steps';
import { useCardPlace, useTargetBox } from './use-placing';

// The ring sits this far outside its target, in CSS pixels.
const RING_SPACE = 4;
// Above the window's dialogs and tool windows, so the tour is never hidden under them.
const TOUR_LAYER = 30;

const CARD_STYLE: CSSProperties = {
  position: 'fixed',
  zIndex: TOUR_LAYER,
  boxSizing: 'border-box',
  width: 'min(20rem, calc(100vw - 32px))',
  padding: '1rem',
  border: '1px solid var(--ui-border)',
  borderRadius: 'var(--rbs-radius-panel)',
  background: 'var(--ui-panel)',
  color: 'var(--ui-text)',
  boxShadow: 'var(--rbs-shadow)',
  fontFamily: 'var(--rbs-font)',
};

const BUTTON_STYLE: CSSProperties = {
  minHeight: 'var(--rbs-touch)',
  padding: '0 0.875rem',
  border: '1px solid var(--ui-border)',
  borderRadius: 'var(--rbs-radius-control)',
  background: 'var(--ui-panel)',
  color: 'inherit',
  font: 'inherit',
  cursor: 'pointer',
};

const MAIN_BUTTON_STYLE: CSSProperties = {
  ...BUTTON_STYLE,
  border: '1px solid var(--ui-accent)',
  background: 'var(--ui-accent)',
  color: 'var(--ui-textOnColor)',
};

// A ring around the target, so the eye finds it. Screen readers get the card's words instead.
function TargetRing({ box }: { box: Box }): ReactNode {
  const style: CSSProperties = {
    position: 'fixed',
    zIndex: TOUR_LAYER,
    left: box.left - RING_SPACE,
    top: box.top - RING_SPACE,
    width: box.right - box.left + 2 * RING_SPACE,
    height: box.bottom - box.top + 2 * RING_SPACE,
    boxSizing: 'border-box',
    border: '3px solid var(--ui-accent)',
    borderRadius: 'var(--rbs-radius-panel)',
    pointerEvents: 'none',
  };
  return <div aria-hidden="true" style={style} />;
}

type StepButtonsProps = {
  api: PluginApi;
  index: number;
  count: number;
  goTo: (index: number) => void;
  end: () => void;
};

// One button stays Next, then Done, so focus never jumps while stepping through. Back shows from step 2.
function StepButtons({ api, index, count, goTo, end }: StepButtonsProps): ReactNode {
  const nextRef = useRef<HTMLButtonElement>(null);
  const isLast = index >= count - 1;
  function goNext(): void {
    goTo(index + 1);
  }
  function goBack(): void {
    goTo(index - 1);
    // Back goes away on the first step, so focus moves on to Next.
    if (index === 1) nextRef.current?.focus();
  }
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
      {index > 0 && (
        <button type="button" style={BUTTON_STYLE} onClick={goBack}>
          {api.text.find('back')}
        </button>
      )}
      {!isLast && (
        <button type="button" style={BUTTON_STYLE} onClick={end}>
          {api.text.find('skip')}
        </button>
      )}
      <button
        ref={nextRef}
        type="button"
        style={{ ...MAIN_BUTTON_STYLE, marginInlineStart: 'auto' }}
        onClick={isLast ? end : goNext}
      >
        {api.text.find(isLast ? 'done' : 'next')}
      </button>
    </div>
  );
}

type TourCardProps = { api: PluginApi; steps: readonly TourStep[]; end: () => void };

type StepWordsProps = {
  api: PluginApi;
  titleId: string;
  step: TourStep;
  number: number;
  count: number;
};

// The count and the words are read out at each step, as a polite live region (09 §13.1).
function StepWords({ api, titleId, step, number, count }: StepWordsProps): ReactNode {
  const countWords = api.text
    .find('stepCount')
    .replace('{number}', String(number))
    .replace('{count}', String(count));
  return (
    <>
      <h2 id={titleId} style={{ margin: 0, fontSize: '1rem' }}>
        {api.text.find('title')}
      </h2>
      <div aria-live="polite">
        {/* A slide's "Show me" points at one part only, so it needs no count. */}
        {count > 1 && (
          <p style={{ margin: '0.25rem 0', color: 'var(--ui-muted)', fontSize: '0.8125rem' }}>
            {countWords}
          </p>
        )}
        <p style={{ margin: '0 0 1rem' }}>{api.text.find(step.text)}</p>
      </div>
    </>
  );
}

// Escape here ends the tour only; it must not also stop the program (09 §7.1).
function endOnEscape(event: KeyboardEvent, end: () => void): void {
  if (event.key !== 'Escape') return;
  event.preventDefault();
  end();
}

/** The pointer tour: a card beside each shown target in turn, with Back, Skip and Next. Not modal, so the window stays usable. */
export function TourCard({ api, steps, end }: TourCardProps): ReactNode {
  const [index, setIndex] = useState(0);
  const cardRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const step = steps[index] ?? { target: '', text: '' };
  const target = useTargetBox(step.target);
  const place = useCardPlace(cardRef, target);
  const isPlaced = place !== undefined;
  // The card takes focus once it shows, so a keyboard or screen reader user is in it at once.
  useEffect(() => {
    if (isPlaced) cardRef.current?.focus();
  }, [isPlaced]);
  // Hidden until it is measured and placed, so it never flashes in the corner.
  const visibility: CSSProperties['visibility'] = isPlaced ? 'visible' : 'hidden';
  return (
    <>
      {target !== undefined && <TargetRing box={target} />}
      <div
        ref={cardRef}
        role="dialog"
        aria-labelledby={titleId}
        tabIndex={-1}
        style={{ ...CARD_STYLE, ...place, visibility }}
        onKeyDown={(event) => {
          endOnEscape(event, end);
        }}
      >
        <StepWords
          api={api}
          titleId={titleId}
          step={step}
          number={index + 1}
          count={steps.length}
        />
        <StepButtons api={api} index={index} count={steps.length} goTo={setIndex} end={end} />
      </div>
    </>
  );
}
