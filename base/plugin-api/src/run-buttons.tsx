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
  // A run is on, or about to be, so Play is Stop.
  canStop: boolean;
  isSlow: boolean;
  onPlay: () => void;
  onStop: () => void;
  onStep: () => void;
  onSlowChange: (isSlow: boolean) => void;
  // Pause or Resume, shown between Play and Step.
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

// One button, so keyboard focus stays on it. Both words take their room, so no button beside it moves when they change.
function PlayButton({ words, canStop, onPlay, onStop }: RunButtonsProps): ReactNode {
  const label = canStop ? words.stop : words.play;
  return (
    <button
      type="button"
      className="rbs-icon-button rbs-play"
      aria-label={label}
      data-tip={label}
      data-works-behind-dialog={canStop ? '' : undefined}
      onClick={canStop ? onStop : onPlay}
      onKeyDown={(event) => {
        // Held down, Enter presses again and again: Play and Stop would take turns.
        if (event.repeat && event.key === 'Enter') event.preventDefault();
      }}
    >
      <Icon name={canStop ? 'stop' : 'play'} />
      <span className="rbs-button-words">
        <span hidden={canStop}>{words.play}</span>
        <span hidden={!canStop}>{words.stop}</span>
      </span>
    </button>
  );
}

/** Play, which is Stop during a run, and Pause, then the quieter Step and Slow switch, as the toolbar's run buttons and the welcome tour both show them. */
export function RunButtons(props: RunButtonsProps): ReactNode {
  const { words } = props;
  return (
    <>
      <PlayButton {...props} />
      {props.pauseButton}
      <span className="rbs-run-quiet">
        <IconButton icon="step" label={words.step} onClick={props.onStep} />
        <SpeedButton {...props} />
      </span>
    </>
  );
}
