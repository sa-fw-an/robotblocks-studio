import { useEffect, useState } from 'react';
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
  const [focusButton, setFocusButton] = useState<StageButton | undefined>(undefined);

  useEffect(() => {
    if (focusButton === undefined) return;
    card?.querySelector<HTMLElement>(`[data-card-button="${focusButton}"]`)?.focus();
  }, [card, memory.mode, focusButton]);

  function changeMode(mode: StageMode): void {
    remember({ ...memory, mode });
    if (mode === 'full') setFocusButton('back');
    else if (memory.mode === 'full') setFocusButton('maximize');
    else setFocusButton(undefined);
  }

  // Esc leaves full screen before it does anything else, like stopping the program.
  function leaveOnEscape(event: KeyboardEvent): void {
    if (memory.mode !== 'full' || event.key !== 'Escape') return;
    event.preventDefault();
    changeMode('card');
  }

  return { changeMode, leaveOnEscape };
}
