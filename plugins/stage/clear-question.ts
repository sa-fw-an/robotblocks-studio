import { useSyncExternalStore } from 'react';
import type { PluginApi } from '@rbs/plugin-api';

// The Clear button and Alt+E share one question, so it shows in one place whichever asked.
type Question = { isAsking: boolean; listeners: Set<() => void> };

const questions = new WeakMap<PluginApi, Question>();

function questionFor(api: PluginApi): Question {
  const found = questions.get(api);
  if (found !== undefined) return found;
  const made: Question = { isAsking: false, listeners: new Set() };
  questions.set(api, made);
  return made;
}

/** Shows or hides the "Clear the stage?" question. */
export function setAskingToClear(api: PluginApi, isAsking: boolean): void {
  const question = questionFor(api);
  question.isAsking = isAsking;
  for (const listener of question.listeners) listener();
}

/** Whether the "Clear the stage?" question shows now, drawn again each time that changes. */
export function useAskingToClear(api: PluginApi): boolean {
  const question = questionFor(api);
  return useSyncExternalStore(
    (changed) => {
      question.listeners.add(changed);
      return () => question.listeners.delete(changed);
    },
    () => question.isAsking,
  );
}
