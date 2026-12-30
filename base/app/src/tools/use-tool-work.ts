import { useEffect, useRef, useState } from 'react';
import type { PlainValue, ToolWindow } from '@rbs/plugin-api';
import type { ProjectSource } from '../project-source';
import type { UserSettings } from '../window/user-settings';
import { browserWorkSetting, makeWorkStep, readBrowserWork, readWork } from './tool-work';
import type { WorkPlace } from './tool-work';

// Saves this close together are one action, like a drag, so one undo takes it back.
const ONE_ACTION_MS = 500;

type ToolWorkParts = {
  project: ProjectSource;
  userSettings: UserSettings;
  place: WorkPlace;
  // The tool's title as a text key, which Undo says: "Undid: Phrase maker".
  label: string;
  // The tool holds work not saved yet, like a recording that still runs.
  hasUnsavedWork: boolean;
  // Another project opened, where the tool block that opened this tool doesn't exist.
  forgetBlock: () => void;
};

function sameText(first: PlainValue | undefined, second: PlainValue | undefined): boolean {
  return JSON.stringify(first) === JSON.stringify(second);
}

// Counts the times undo, redo, another person or another project changed the work under an open tool, so it is drawn again.
// Another person's change waits while the tool holds unsaved work, which drawing it again would lose.
function useWorkChanges({ project, place, hasUnsavedWork, forgetBlock }: ToolWorkParts): number {
  const [changes, setChanges] = useState(0);
  const [waitingChanges, setWaitingChanges] = useState(0);
  const { tool, openedFrom } = place;
  const shown = useRef<PlainValue | undefined>(undefined);
  const latestForget = useRef(forgetBlock);
  latestForget.current = forgetBlock;
  const mustWait = useRef(hasUnsavedWork);
  mustWait.current = hasUnsavedWork;
  useEffect(() => {
    shown.current = readWork(project.read(), { tool, openedFrom });
    return project.subscribe((update) => {
      const isOtherProject = update.kind === 'opened';
      const from = isOtherProject ? undefined : openedFrom;
      const work = readWork(project.read(), { tool, openedFrom: from });
      const isSame = sameText(work, shown.current);
      shown.current = work;
      if (isOtherProject) latestForget.current();
      if (isSame) return;
      const source = update.kind === 'changed' ? update.change.source : undefined;
      if (source === 'shared' && mustWait.current) {
        setWaitingChanges((count) => count + 1);
        return;
      }
      setWaitingChanges(0);
      if (source !== 'tool') setChanges((count) => count + 1);
    });
  }, [project, tool, openedFrom]);
  useEffect(() => {
    if (hasUnsavedWork || waitingChanges === 0) return;
    setWaitingChanges(0);
    setChanges((count) => count + 1);
  }, [hasUnsavedWork, waitingChanges]);
  return changes;
}

// While the tool is open each change to its work is its own undo step; closing it joins them into one.
function useToolVisit({ project, place, label }: ToolWorkParts): void {
  const { tool, openedFrom } = place;
  useEffect(() => project.startVisit(label), [project, label, tool, openedFrom]);
}

// Keeps the work with an edit step at once, so there is never work waiting that a closed page could lose.
function useSaveWork({ project, place, label }: ToolWorkParts): ToolWindow['saveWork'] {
  const lastSave = useRef({ time: -Infinity, label });
  const endAction = useRef<() => void>(() => undefined);
  return (work, step) => {
    const workStep = makeWorkStep(project.read(), place, work, label);
    const save = { time: performance.now(), label: step?.label ?? label };
    const { time, label: lastLabel } = lastSave.current;
    const isSameAction = save.time - time <= ONE_ACTION_MS && save.label === lastLabel;
    if (!isSameAction) endAction.current = project.startVisit(save.label);
    lastSave.current = save;
    const blockChanges = step?.changes ?? [];
    project.apply({ ...workStep, ...step, changes: [...blockChanges, ...workStep.changes] });
    endAction.current();
  };
}

// Work the tool still holds would be gone with the page, so the browser asks before it leaves.
function useAskBeforeLeaving(hasUnsavedWork: boolean): void {
  useEffect(() => {
    if (!hasUnsavedWork) return;
    const ask = (event: Event) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', ask);
    return () => {
      window.removeEventListener('beforeunload', ask);
    };
  }, [hasUnsavedWork]);
}

/** A tool's work, kept in the project with edit steps, and how often it changed under the tool. */
export function useToolWork(
  parts: ToolWorkParts,
): Pick<ToolWindow, 'savedWork' | 'saveWork'> & { changes: number } {
  const { project, userSettings, place } = parts;
  const changes = useWorkChanges(parts);
  useToolVisit(parts);
  useAskBeforeLeaving(parts.hasUnsavedWork);
  const saveWork = useSaveWork(parts);
  const now = project.read();
  const inBrowser = userSettings.read()[browserWorkSetting(place.tool)];
  return {
    changes,
    savedWork: readWork(now, place) ?? readBrowserWork(inBrowser, now, place),
    saveWork,
  };
}
