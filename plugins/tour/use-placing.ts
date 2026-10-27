import { useEffect, useLayoutEffect, useState } from 'react';
import type { RefObject } from 'react';
import { placeCard } from './card-place';
import { findTarget } from './tour-steps';
import type { Box } from './tour-steps';

function readViewport() {
  return { width: window.innerWidth, height: window.innerHeight };
}

function measureTarget(name: string): Box | undefined {
  const box = findTarget(name)?.getBoundingClientRect();
  if (box === undefined) return undefined;
  return { left: box.left, top: box.top, right: box.right, bottom: box.bottom };
}

/** Where the target is on the page, measured again when the page resizes or scrolls. */
export function useTargetBox(name: string): Box | undefined {
  const [box, setBox] = useState(() => measureTarget(name));
  useEffect(() => {
    function measure(): void {
      setBox(measureTarget(name));
    }
    measure();
    window.addEventListener('resize', measure);
    // Captured, so a scroll inside any part of the window moves the ring too.
    window.addEventListener('scroll', measure, true);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [name]);
  return box;
}

type Place = { left: number; top: number };

function isSamePlace(first: Place | undefined, second: Place): boolean {
  return first?.left === second.left && first.top === second.top;
}

/** Where the card goes beside the target: measured after each draw, since the words change its height. */
export function useCardPlace(
  card: RefObject<HTMLElement | null>,
  target: Box | undefined,
): Place | undefined {
  const [place, setPlace] = useState<Place | undefined>(undefined);
  useLayoutEffect(() => {
    const element = card.current;
    if (element === null || target === undefined) return;
    const size = { width: element.offsetWidth, height: element.offsetHeight };
    const isRightToLeft = document.documentElement.dir === 'rtl';
    const next = placeCard(target, size, readViewport(), isRightToLeft);
    if (!isSamePlace(place, next)) setPlace(next);
  });
  return place;
}
