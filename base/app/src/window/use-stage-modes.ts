import { useEffect, useRef } from 'react';
import type { KeyboardEvent } from 'react';
import type { StageCardMemory, StageMode } from './stage-card-place';

/** The stage header's buttons: minimize, maximize, and Back to window. */
type StageButton = 'minimize' | 'maximize' | 'back';

/** Switches the stage window between window, full screen and minimized. Going full screen and coming back puts
    focus on the button that changes it back; the tray moves focus for minimize. */
export function useStageModes(
  card: HTMLElement | null,
  memory: StageCardMemory,
  remember: (next: StageCardMemory) => void,
) {
  // Set by a button press and used up once, so a later change by key leaves the focus where it is.
  const buttonToFocus = useRef<StageButton | undefined>(undefined);

  useEffect(() => {
    const button = buttonToFocus.current;
    if (button === undefined) return;
    buttonToFocus.current = undefined;
    card?.querySelector<HTMLElement>(`[data-card-button="${button}"]`)?.focus();
  }, [card, memory.mode]);

  function changeMode(mode: StageMode): void {
    if (mode === 'full') buttonToFocus.current = 'back';
    else if (memory.mode === 'full') buttonToFocus.current = 'maximize';
    remember({ ...memory, mode });
  }

  // Esc leaves full screen before it does anything else, like stopping the program.
  function leaveOnEscape(event: KeyboardEvent): void {
    if (memory.mode !== 'full' || event.key !== 'Escape') return;
    event.preventDefault();
    changeMode('card');
  }

  return { changeMode, leaveOnEscape };
}
