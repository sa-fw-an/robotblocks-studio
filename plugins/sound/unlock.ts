import type { SoundOutput } from './sound-output';

/** Turns sound on at a click or key press, now and after the system stops it. Gives back a way to stop listening. */
export function unlockOnTouch(output: Pick<SoundOutput, 'ready' | 'isUnlocked'>): () => void {
  // Browsers start sound only during a click or key press; any one on the page will do (07 §11).
  const listener = (): void => {
    if (!output.isUnlocked()) void output.ready();
  };
  window.addEventListener('click', listener);
  window.addEventListener('keydown', listener);
  return () => {
    window.removeEventListener('click', listener);
    window.removeEventListener('keydown', listener);
  };
}
