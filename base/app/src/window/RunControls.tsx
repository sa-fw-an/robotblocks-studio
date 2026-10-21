import { useEffect, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import type { RunStatus } from '@rbs/engine';
import type { FindText } from '../find-text';
import { Icon, IconButton } from './icons';
import type { RunEngine, RunSource } from './run-source';

type RunControlsProps = {
  run: RunSource;
  engine: RunEngine;
  // From the `app.slowSpeed` user setting (09 §12).
  slowSeconds: number;
  findText: FindText;
};

type SpeedSwitchProps = {
  isSlow: boolean;
  setIsSlow: (isSlow: boolean) => void;
  findText: FindText;
};

// The switch only turns Slow on and off; how slow is a setting (06 §11).
function SpeedSwitch({ isSlow, setIsSlow, findText }: SpeedSwitchProps): ReactNode {
  return (
    <div className="rbs-speed" role="group" aria-label={findText('window.speed')}>
      <button
        type="button"
        aria-pressed={!isSlow}
        onClick={() => {
          setIsSlow(false);
        }}
      >
        {findText('window.normal')}
      </button>
      <button
        type="button"
        aria-pressed={isSlow}
        onClick={() => {
          setIsSlow(true);
        }}
      >
        {findText('window.slow')}
      </button>
    </div>
  );
}

type PauseButtonProps = { status: RunStatus; engine: RunEngine; findText: FindText };

// Pause shows only during a run. It turns into Resume in place, so keyboard focus stays on it (09 §5).
function PauseButton({ status, engine, findText }: PauseButtonProps): ReactNode {
  if (status === 'stopped') return null;
  const isPaused = status === 'paused';
  return (
    <IconButton
      icon={isPaused ? 'play' : 'pause'}
      label={findText(isPaused ? 'window.resume' : 'window.pause')}
      onClick={() => {
        if (isPaused) engine.resume();
        else engine.pause();
      }}
    />
  );
}

/** Play, Stop, Pause or Resume, Step and the Normal/Slow switch: the `toolbar.run` space (09 §3, §5). */
export function RunControls({ run, engine, slowSeconds, findText }: RunControlsProps): ReactNode {
  const { status } = useSyncExternalStore(run.subscribe, run.read);
  const [isSlow, setIsSlow] = useState(false);
  const [needsStartHint, setNeedsStartHint] = useState(false);
  useEffect(() => {
    engine.setSlow(isSlow ? slowSeconds : undefined);
  }, [engine, isSlow, slowSeconds]);

  async function pressPlay(): Promise<void> {
    setNeedsStartHint(!(await run.play()));
  }

  return (
    <div
      id="run-controls"
      className="rbs-run"
      role="group"
      aria-label={findText('window.runControls')}
      tabIndex={-1}
    >
      <button type="button" className="rbs-play" onClick={() => void pressPlay()}>
        <Icon name="play" />
        {findText('window.play')}
      </button>
      <IconButton
        icon="stop"
        label={findText('window.stop')}
        onClick={() => {
          engine.stop();
        }}
      />
      <PauseButton status={status} engine={engine} findText={findText} />
      <IconButton icon="step" label={findText('window.step')} onClick={() => void run.step()} />
      <SpeedSwitch isSlow={isSlow} setIsSlow={setIsSlow} findText={findText} />
      <span className="rbs-run-hint">
        {needsStartHint && status === 'stopped' ? findText('window.noStartHint') : ''}
      </span>
    </div>
  );
}
