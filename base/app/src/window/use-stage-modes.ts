import { useEffect, useState } from 'react';
import type { KeyboardEvent } from 'react';
import type { StageCardMemory, StageMode } from './stage-card-place';

/** The button that changes a mode back: full screen, leave full screen, hide, or show. */
export type StageButton = 'full' | 'leave' | 'hide' | 'show';

// Each mode change puts focus on the button that changes it back.
const BUTTON_BACK: Record<StageMode, StageButton> = { full: 'leave', hidden: 'show', card: 'hide' };

/** Switches the stage card between card, full screen and hidden, and moves focus to match. */
export function useStageModes(
  card: HTMLElement | null,
  memory: StageCardMemory,
  remember: (next: StageCardMemory) => void,
) {
  const [focusButton, setFocusButton] = useState<StageButton | undefined>(undefined);

  useEffect(() => {
    if (focusButton === undefined) return;
    card?.querySelector<HTMLElement>(`[data-card-button="${focusButton}"]`)?.focus();
  }, [card, memory.mode, focusButton]);

  function changeMode(mode: StageMode): void {
    // Leaving full screen goes back to the full-screen button, where the user came from.
    const button = memory.mode === 'full' && mode === 'card' ? 'full' : BUTTON_BACK[mode];
    remember({ ...memory, mode });
    setFocusButton(button);
  }

  // Esc leaves full screen before it does anything else, like stopping the program.
  function leaveOnEscape(event: KeyboardEvent): void {
    if (memory.mode !== 'full' || event.key !== 'Escape') return;
    event.preventDefault();
    changeMode('card');
  }

  return { changeMode, leaveOnEscape };
}
