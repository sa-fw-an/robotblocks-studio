import { useEffect } from 'react';
import type { Engine } from '@rbs/engine';
import type { RunFeedbackSource } from '../editor/run-feedback';

type DrawingEngine = Pick<Engine, 'showDueDrawings'>;
type FrameEngine = DrawingEngine & Pick<Engine, 'onVisualsComing' | 'hasVisualsComing'>;
type Glows = Pick<RunFeedbackSource, 'showDueHighlights'>;

/** Shows every due drawing and block glow at once. A hidden tab gets no screen frames, so its wake-up timer calls this. */
export function showDueVisuals(engine: DrawingEngine, feedback: Glows): void {
  engine.showDueDrawings();
  feedback.showDueHighlights();
}

/** Shows the due drawings and block glows on each screen frame while the engine has any coming. With none, it asks
 * for no frames, which saves the battery, until the engine books the next one. */
export function useVisualFrames(engine: FrameEngine, feedback: Glows): void {
  useEffect(() => {
    let frame: number | undefined;
    const askForFrame = (): void => {
      frame ??= requestAnimationFrame(onFrame);
    };
    const onFrame = (): void => {
      frame = undefined;
      showDueVisuals(engine, feedback);
      if (engine.hasVisualsComing()) askForFrame();
    };
    const stopListening = engine.onVisualsComing(askForFrame);
    // Something may have been booked before this engine was listened to.
    askForFrame();
    return () => {
      stopListening();
      if (frame !== undefined) cancelAnimationFrame(frame);
    };
  }, [engine, feedback]);
}
