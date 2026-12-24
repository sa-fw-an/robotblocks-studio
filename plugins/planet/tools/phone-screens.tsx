import { useEffect, useRef } from 'react';
import type { KeyboardEvent, ReactNode, RefObject } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { Planet } from './use-planet';

/** On a phone the picked project's Time travel is a screen of its own, and the focus moves with it, which also scrolls
 * there. On a wide window the way back is hidden, so it takes no focus and nothing moves. */
export function usePhoneScreens(planet: Planet, isTravel: boolean) {
  const back = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLElement>(null);
  const isGoingBack = useRef(false);
  useEffect(() => {
    if (isTravel) back.current?.focus();
    else if (isGoingBack.current) {
      // Opened from the menu, no card was pressed, so the first one takes the focus.
      (card.current ?? list.current?.querySelector<HTMLElement>('.planet-card'))?.focus();
    }
    isGoingBack.current = false;
  }, [isTravel]);
  const pick = (pressed: HTMLElement) => {
    card.current = pressed;
  };
  const goBack = () => {
    isGoingBack.current = true;
    planet.state.show('mine');
  };
  // On a phone Escape goes back one screen, as the button does. On a wide window it closes the page.
  const goBackOnEscape = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || back.current?.checkVisibility() !== true) return;
    event.preventDefault();
    event.stopPropagation();
    goBack();
  };
  return { back, list, pick, goBack, goBackOnEscape };
}

type BackProps = { planet: Planet; place: RefObject<HTMLButtonElement | null>; goBack: () => void };

/** The way from Time travel back to the list, which only a small screen shows. */
export function BackToList({ planet, place, goBack }: BackProps): ReactNode {
  return (
    <button
      ref={place}
      type="button"
      className="planet-button planet-back-to-list"
      onClick={goBack}
    >
      <Icon name="previous" />
      {planet.api.text.find('screens.mine')}
    </button>
  );
}
