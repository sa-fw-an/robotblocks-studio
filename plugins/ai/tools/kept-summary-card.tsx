import { useCallback, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { readSummary, removeSummaryStep } from '../kept-summary';
import { AnswerText } from './answer-text';

// Undo, or opening another project, changes the summary too.
function useKeptSummary(api: PluginApi): string | undefined {
  const listen = useCallback(
    (hear: () => void) => {
      const stops = [
        api.messages.on('program.changed', hear),
        api.messages.on('program.opened', hear),
      ];
      return () => {
        for (const stop of stops) stop();
      };
    },
    [api],
  );
  return useSyncExternalStore(listen, () => readSummary(api.program.read()));
}

/** The summary of the last talk, kept in the project, with a way to take it out. Nothing when there is none. */
export function KeptSummaryCard({ api }: { api: PluginApi }): ReactNode {
  const summary = useKeptSummary(api);
  if (summary === undefined) return null;
  const title = api.text.find('reflect.kept');
  return (
    <section className="ai-kept" aria-label={title}>
      <h3>{title}</h3>
      <AnswerText text={summary} linkBlocks={() => undefined} linkTip="" />
      <p className="ai-note">{api.text.find('reflect.keptNote')}</p>
      <button
        type="button"
        onClick={() => {
          api.program.apply(removeSummaryStep(api.program.read()));
        }}
      >
        {api.text.find('reflect.removeKept')}
      </button>
    </section>
  );
}
