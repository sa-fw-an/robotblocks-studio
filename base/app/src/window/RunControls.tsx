import { useEffect, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import type { RunStatus } from '@rbs/engine';
import { IconButton, RunButtons } from '@rbs/plugin-api';
import type { RunButtonWords } from '@rbs/plugin-api';
import type { Announcer } from '../access/announcer';
import type { FindText } from '../find-text';
import { fillWords } from './language-files';
import type { RunEngine, RunSource } from './run-source';

type RunControlsProps = {
  run: RunSource;
  engine: RunEngine;
  // From the `app.slowSpeed` user setting (09 §12).
  slowSeconds: number;
  announcer: Announcer;
  findText: FindText;
};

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

// Play with no Start stack shows a hint, also said out loud through the app's one announcer (09 §5, §13.1).
function usePlay({ run, announcer, findText }: RunControlsProps) {
  const [needsStartHint, setNeedsStartHint] = useState(false);
  async function pressPlay(): Promise<void> {
    const hasStarted = await run.play();
    setNeedsStartHint(!hasStarted);
    if (!hasStarted) announcer.announce(findText('window.noStartHint'));
  }
  return { needsStartHint, pressPlay };
}

function runWords(findText: FindText, isSlow: boolean): RunButtonWords {
  const slow = findText('window.slow');
  const speed = isSlow ? slow : findText('window.normal');
  return {
    play: findText('window.play'),
    stop: findText('window.stop'),
    step: findText('window.step'),
    slow,
    speedTip: fillWords(findText('window.speedNow'), { slow, speed }),
  };
}

/** Play, Stop, Pause or Resume, Step and the Slow switch: the `toolbar.run` space (09 §3, §5). */
export function RunControls(props: RunControlsProps): ReactNode {
  const { run, engine, slowSeconds, findText } = props;
  const { status } = useSyncExternalStore(run.subscribe, run.read);
  const [isSlow, setIsSlow] = useState(false);
  const { needsStartHint, pressPlay } = usePlay(props);
  useEffect(() => {
    engine.setSlow(isSlow ? slowSeconds : undefined);
  }, [engine, isSlow, slowSeconds]);

  return (
    <div
      id="run-controls"
      data-rbs-target="run.controls"
      className="rbs-run"
      role="group"
      aria-label={findText('window.runControls')}
      tabIndex={-1}
    >
      <RunButtons
        words={runWords(findText, isSlow)}
        isSlow={isSlow}
        onPlay={() => void pressPlay()}
        onStop={() => {
          engine.stop();
        }}
        onStep={() => void run.step()}
        onSlowChange={setIsSlow}
        pauseButton={<PauseButton status={status} engine={engine} findText={findText} />}
      />
      <span className="rbs-run-hint">
        {needsStartHint && status === 'stopped' ? findText('window.noStartHint') : ''}
      </span>
    </div>
  );
}
