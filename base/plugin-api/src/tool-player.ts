import { useEffect, useRef, useState } from 'react';

/** Starts a tool's preview, telling `showStep` each step as it sounds and `undefined` at the end. Gives back its stop, which tells `undefined` too. */
export type StartPreview = (showStep: (step: number | undefined) => void) => () => void;

/** A tool's preview: whether one plays, the step that sounds now, and how to start and stop it. */
export type ToolPlayer = {
  // True from the press on Play, before the first step sounds.
  isPlaying: boolean;
  step: number | undefined;
  // Stops the preview that plays, then starts this one.
  play: (start: StartPreview) => void;
  stop: () => void;
};

/** Plays one preview at a time for a tool. Closing the tool stops it. */
export function useToolPlayer(): ToolPlayer {
  const [isPlaying, setIsPlaying] = useState(false);
  const [step, setStep] = useState<number>();
  const stopPreview = useRef<() => void>(() => undefined);
  const stop = () => {
    stopPreview.current();
  };
  useEffect(() => stop, []);
  const play = (start: StartPreview) => {
    stop();
    setIsPlaying(true);
    stopPreview.current = start((shown) => {
      setStep(shown);
      if (shown === undefined) setIsPlaying(false);
    });
  };
  return { isPlaying, step, play, stop };
}
