import { useEffect } from 'react';

/** Calls `showFrame` on every screen frame while the view is on the page (07 §5). */
export function useScreenFrames(showFrame: () => void): void {
  useEffect(() => {
    let frame = 0;
    const onFrame = (): void => {
      showFrame();
      frame = requestAnimationFrame(onFrame);
    };
    frame = requestAnimationFrame(onFrame);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [showFrame]);
}
