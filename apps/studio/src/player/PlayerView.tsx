import { useEffect, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import type { RunSource } from '@rbs/app';
import type { Base } from '../start-base';
import words from './text/en.json';

// Booked drawings show on screen frames, as in the app's window (07 §5).
function useDrawingFrames(base: Base): void {
  useEffect(() => {
    let frame = 0;
    function showFrame(): void {
      base.engine.showDueDrawings();
      frame = requestAnimationFrame(showFrame);
    }
    frame = requestAnimationFrame(showFrame);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [base]);
}

// Every piece a plugin puts in the stage space, like the stage itself (09 §3.2).
function StagePieces({ base }: { base: Base }): ReactNode {
  const pieces = [...base.kernel.registry.pieces].filter(([, piece]) => piece.space === 'stage');
  return pieces.map(([fullName, piece]) => {
    const View = piece.view;
    if (View === undefined) return null;
    const plugin = fullName.slice(0, fullName.indexOf('.'));
    return <View key={fullName} api={base.kernel.apiFor(plugin)} />;
  });
}

/** The play-only page: the project's title, one Play/Stop button, and the stage. No editor (05 §11.4). */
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
