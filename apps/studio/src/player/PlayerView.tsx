import { useMemo, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { useVisualFrames } from '@rbs/app';
import type { RunSource } from '@rbs/app';
import { pluginOfName } from '@rbs/plugin-api';
import type { Base } from '../start-base';
import words from './text/en.json';

// Booked drawings show on screen frames, as in the app's window. No blocks are drawn, so their glows are dropped.
function useDrawingFrames({ engine }: Base): void {
  const glows = useMemo(
    () => ({ showDueHighlights: () => void engine.takeDueHighlights() }),
    [engine],
  );
  useVisualFrames(engine, glows);
}

// Every piece a plugin puts in the stage space, like the stage itself.
function StagePieces({ base }: { base: Base }): ReactNode {
  const pieces = [...base.kernel.registry.pieces].filter(([, piece]) => piece.space === 'stage');
  return pieces.map(([fullName, piece]) => {
    const View = piece.view;
    if (View === undefined) return null;
    const plugin = pluginOfName(fullName);
    return <View key={fullName} api={base.kernel.apiFor(plugin)} />;
  });
}

/** The play-only page: the project's title, one Play/Stop button, and the stage. No editor. */
export function PlayerView(props: { base: Base; run: RunSource; title: string }): ReactNode {
  const { base, run } = props;
  const status = useSyncExternalStore(run.subscribe, () => run.read().status);
  useDrawingFrames(base);
  const isStopped = status === 'stopped';
  return (
    <main className="rbs-player">
      <h1>{props.title}</h1>
      <button
        type="button"
        onClick={() => {
          if (isStopped) void run.play();
          else base.engine.stop();
        }}
      >
        {isStopped ? words.play : words.stop}
      </button>
      <StagePieces base={base} />
    </main>
  );
}
