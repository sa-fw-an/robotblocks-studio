import type { ReactNode } from 'react';
import { Icon, IconButton } from './icons';

/** The run buttons' words in the user's language. `speedTip` names the speed chosen now. */
export type RunButtonWords = {
  play: string;
  stop: string;
  step: string;
  slow: string;
  speedTip: string;
};

/** What the run buttons show, and what each press does. */
export type RunButtonsProps = {
  words: RunButtonWords;
  isSlow: boolean;
  onPlay: () => void;
  onStop: () => void;
  onStep: () => void;
  onSlowChange: (isSlow: boolean) => void;
  // Pause or Resume, shown between Stop and Step during a run (09 §5).
  pauseButton?: ReactNode;
};

// The needle leans back when the program runs slowly, so the state shows without words.
function SpeedButton({ words, isSlow, onSlowChange }: RunButtonsProps): ReactNode {
  return (
    <button
      type="button"
      className="rbs-icon-button rbs-speed"
      aria-label={words.slow}
      aria-pressed={isSlow}
      data-tip={words.speedTip}
      onClick={() => {
        onSlowChange(!isSlow);
      }}
    >
      <Icon name={isSlow ? 'slowDial' : 'dial'} />
    </button>
  );
}

/** Play, Stop, Step and the Slow switch, as the toolbar's run tray and the welcome tour both show them (09 §5). */
export function RunButtons(props: RunButtonsProps): ReactNode {
  const { words } = props;
  return (
    <>
      <button
        type="button"
        className="rbs-icon-button rbs-play"
        aria-label={words.play}
        data-tip={words.play}
        onClick={props.onPlay}
      >
        <Icon name="play" />
      </button>
      <IconButton icon="stop" label={words.stop} onClick={props.onStop} />
      {props.pauseButton}
      <IconButton icon="step" label={words.step} onClick={props.onStep} />
      <SpeedButton {...props} />
    </>
  );
}
