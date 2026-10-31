import type { ReactNode } from 'react';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import type { LiveThread } from '../live-score';
import { useLiveScore } from './use-live-score';

// A thread is named by its Start block, or "turtle 2" when that has no name.
function threadName(api: PluginApi, thread: LiveThread): string {
  if (thread.name !== '') return thread.name;
  return api.text.find('turtleNumber').replace('{number}', String(thread.id));
}

/** The Live score: what the program plays and draws, as sheet music, while it runs (11 §6.4). */
export function LiveScoreView({ api }: ToolProps): ReactNode {
  const { score } = useLiveScore(api);
  const threads = score.threads.filter(
    (thread) => thread.notes.length > 0 || thread.moves.length > 0,
  );
  if (threads.length === 0) return <p className="rbs-tool-stack">{api.text.find('empty')}</p>;
  return (
    <ul className="rbs-tool-stack">
      {threads.map((thread) => (
        <li key={thread.id}>{threadName(api, thread)}</li>
      ))}
    </ul>
  );
}
