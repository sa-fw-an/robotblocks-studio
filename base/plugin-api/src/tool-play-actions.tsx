import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { PluginApi } from './api';
import { ToolActions } from './tool-recipe';
import type { ToolAction } from './tool-recipe';

const RUN_CHANGES = ['run.started', 'run.stopped', 'run.finished'];

/** Whether the program runs now, a paused one included, so a tool's Play can turn into Stop. */
export function useIsRunning(api: PluginApi): boolean {
  const [isRunning, setIsRunning] = useState(() => api.engine.status() !== 'stopped');
  useEffect(() => {
    const stops = RUN_CHANGES.map((message) =>
      api.messages.on(message, () => {
        setIsRunning(message === 'run.started');
      }),
    );
    return () => {
      for (const stop of stops) stop();
    };
  }, [api]);
  return isRunning;
}

/** What the action bar of a tool that plays the program shows: the words for Play and Stop, and any other actions. */
export type ToolPlayActionsProps = {
  api: PluginApi;
  words: { play: string; stop: string };
  // There is nothing to play yet.
  isDisabled: boolean;
  others?: ToolAction[];
};

/** The action bar of a tool for the running program: its main action plays the program, and stops it while it runs. */
export function ToolPlayActions(props: ToolPlayActionsProps): ReactNode {
  const { api, words, isDisabled, others = [] } = props;
  const isRunning = useIsRunning(api);
  const play: ToolAction = {
    name: 'play',
    label: words.play,
    icon: 'play',
    isDisabled,
    act: () => void api.tools.play(),
  };
  const stop: ToolAction = {
    name: 'stop',
    label: words.stop,
    icon: 'stop',
    act: () => {
      api.tools.stop();
    },
  };
  return <ToolActions main={isRunning ? stop : play} others={others} />;
}
