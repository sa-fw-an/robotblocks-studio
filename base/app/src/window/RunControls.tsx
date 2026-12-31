import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { Icon, IconButton, RunButtons } from '@rbs/plugin-api';
import type { RunButtonWords, RunState } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import type { ProjectSource } from '../project-source';
import { fillWords } from './language-files';
import { canStop } from './run-source';
import type { RunEngine, RunSource } from './run-source';
import type { SharedPlay } from './use-play';
import { useProject } from './use-project';

type RunControlsProps = {
  run: RunSource;
  engine: RunEngine;
  project: Pick<ProjectSource, 'read' | 'subscribe'>;
  // Adds a block that starts on Play. Undefined when no plugin that is on has one.
  addStartBlock: (() => void) | undefined;
  // From the `app.slowSpeed` user setting.
  slowSeconds: number;
  play: SharedPlay;
  findText: FindText;
};

type PauseButtonProps = { status: RunState; engine: RunEngine; findText: FindText };

// Greyed while nothing runs, so no button moves when a run starts. It turns into Resume in place, so keyboard focus
// stays on it.
function PauseButton({ status, engine, findText }: PauseButtonProps): ReactNode {
  const isPaused = status === 'paused';
  return (
    <IconButton
      icon={isPaused ? 'play' : 'pause'}
      label={findText(isPaused ? 'window.resume' : 'window.pause')}
      isDisabled={status === 'stopped'}
      onClick={() => {
        if (isPaused) engine.resume();
        else engine.pause();
      }}
    />
  );
}

// Read again after every change to the project, so the hint goes once a stack can start.
function useStartHint({ run, project, play }: RunControlsProps): boolean {
  useProject(project);
  return play.hasFoundNoStart && !run.hasPlayStack();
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

// What the run does besides playing: a block that is still being found, or one that loops.
function RunSign({ run, findText }: Pick<RunControlsProps, 'run' | 'findText'>): ReactNode {
  const { isFinding, loopedBlock } = useSyncExternalStore(run.subscribe, run.read);
  if (isFinding === true) {
    return (
      <span className="rbs-run-sign" role="status">
        {findText('window.findingBlock')}
      </span>
    );
  }
  if (loopedBlock === undefined) return null;
  return (
    <span className="rbs-run-sign">
      <Icon name="loop" />
      {findText('window.looping')}
    </span>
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

/** Play or Stop, Pause or Resume, Step and the Slow switch: the `toolbar.run` space. */
export function RunControls(props: RunControlsProps): ReactNode {
  const { run, engine, slowSeconds, play, findText } = props;
  const view = useSyncExternalStore(run.subscribe, run.read);
  const { isSlow, setIsSlow } = play;
  const needsStartHint = useStartHint(props);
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
      data-state={view.status}
      role="group"
      aria-label={findText('window.runControls')}
      tabIndex={-1}
    >
      <RunButtons
        words={runWords(findText, isSlow)}
        canStop={canStop(view)}
        isSlow={isSlow}
        onPlay={() => void play.pressPlay()}
        onStop={run.stop}
        onStep={() => void run.step()}
        onSlowChange={setIsSlow}
        pauseButton={<PauseButton status={view.status} engine={engine} findText={findText} />}
      />
      <RunSign run={run} findText={findText} />
      {needsStartHint && view.status === 'stopped' && (
        <StartHint
          {...props}
          focusPlay={() => tray.current?.querySelector<HTMLElement>('.rbs-play')?.focus()}
        />
      )}
    </div>
  );
}
