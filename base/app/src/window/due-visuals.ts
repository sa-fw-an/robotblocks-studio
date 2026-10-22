import { useCallback } from 'react';
import type { Engine } from '@rbs/engine';
import type { RunFeedbackSource } from '../editor/run-feedback';
import { useScreenFrames } from '../screen-frames';

/** The part of the Engine that shows the drawings plugins booked on the clock (07 §5). */
export type DrawingEngine = Pick<Engine, 'showDueDrawings'>;

// The loop never stops while the window is open, so drawings booked ahead still show after the run ends (07 §5).
export function useDrawingFrames(engine: DrawingEngine): void {
  const showFrame = useCallback(() => {
    engine.showDueDrawings();
  }, [engine]);
  useScreenFrames(showFrame);
}

/** Shows every due drawing and block glow at once. A hidden tab gets no screen frames, so its wake-up timer calls this (07 §5). */
export function showDueVisuals(
  engine: DrawingEngine,
  feedback: Pick<RunFeedbackSource, 'showDueHighlights'>,
): void {
  engine.showDueDrawings();
  feedback.showDueHighlights();
}
