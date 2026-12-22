import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { IconButton, RunButtons } from '@rbs/plugin-api';
import type { RunButtonWords, RunState } from '@rbs/plugin-api';
import type { Announcer } from '../access/announcer';
import type { FindText } from '../find-text';
import type { ProjectSource } from '../project-source';
import { fillWords } from './language-files';
import type { RunEngine, RunSource } from './run-source';
import { useProject } from './use-project';

type RunControlsProps = {
  run: RunSource;
  engine: RunEngine;
  project: Pick<ProjectSource, 'read' | 'subscribe'>;
  // Adds a block that starts on Play. Undefined when no plugin that is on has one.
  addStartBlock: (() => void) | undefined;
  // From the `app.slowSpeed` user setting.
  slowSeconds: number;
  announcer: Announcer;
  findText: FindText;
};

type PauseButtonProps = { status: RunState; engine: RunEngine; findText: FindText };

// Pause shows only during a run. It turns into Resume in place, so keyboard focus stays on it.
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

// Play with no Start stack shows a hint, also said out loud through the app's one announcer. It goes once a stack can start.
function usePlay({ run, project, announcer, findText }: RunControlsProps) {
  const [hasFoundNoStart, setHasFoundNoStart] = useState(false);
  // Read again after every change to the project.
  useProject(project);
  async function pressPlay(): Promise<void> {
    const hasStarted = await run.play();
    setHasFoundNoStart(!hasStarted);
    if (!hasStarted) announcer.announce(findText('window.noStartHint'));
  }
  return { needsStartHint: hasFoundNoStart && !run.hasPlayStack(), pressPlay };
}

type StartHintProps = Pick<RunControlsProps, 'addStartBlock' | 'findText'> & {
  focusPlay: () => void;
};

// The button goes with the hint once it is pressed, so the focus moves to Play, the next thing to press.
function StartHint({ addStartBlock, findText, focusPlay }: StartHintProps): ReactNode {
  return (
    <div className="rbs-run-hint">
      <span>{findText('window.noStartHint')}</span>
      {addStartBlock !== undefined && (
        <button
          type="button"
          className="rbs-add-start"
          onClick={() => {
            addStartBlock();
            focusPlay();
          }}
        >
          {findText('window.addStart')}
        </button>
      )}
    </div>
  );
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

/** Play, Stop, Pause or Resume, Step and the Slow switch: the `toolbar.run` space. */
export function RunControls(props: RunControlsProps): ReactNode {
  const { run, engine, slowSeconds, findText } = props;
  const { status } = useSyncExternalStore(run.subscribe, run.read);
  const [isSlow, setIsSlow] = useState(false);
  const { needsStartHint, pressPlay } = usePlay(props);
  const tray = useRef<HTMLDivElement>(null);
  useEffect(() => {
    engine.setSlow(isSlow ? slowSeconds : undefined);
  }, [engine, isSlow, slowSeconds]);

  return (
    <div
      ref={tray}
      id="run-controls"
      data-rbs-target="run.controls"
      className="rbs-run"
      data-state={status}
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
      {needsStartHint && status === 'stopped' && (
        <StartHint
          {...props}
          focusPlay={() => tray.current?.querySelector<HTMLElement>('.rbs-play')?.focus()}
        />
      )}
    </div>
  );
}
