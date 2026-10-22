import { createContext, useCallback, useContext, useEffect, useMemo, useRef } from 'react';
import { useState, useSyncExternalStore } from 'react';
import type { ReactNode, RefObject } from 'react';
import { useStore } from 'zustand';
import type { Project } from '@rbs/plugin-api';
import type { ProjectSource } from '../project-source';
import { makeMoveStore } from './access-state';
import type { AccessParts, AccessState, MoveStore } from './access-state';
import { mapPlaces, sortStacks } from './block-places';
import { findFirstBlock } from './block-tree';
import type { Focus } from './block-tree';
import { fillWords } from '../window/language-files';
import { cancelMove } from './move-mode';

type AccessContextValue = {
  state: AccessState;
  // The one block or slot with tabIndex 0: the focus, or the first block when focus is gone (08 §13.3).
  tabStop: Focus | undefined;
  treeElement: RefObject<HTMLElement | null>;
  // Keyboard focus only follows the editor view while the user is in the workspace, so it is never stolen.
  hasFocusInside: RefObject<boolean>;
};

const AccessContext = createContext<AccessContextValue | undefined>(undefined);

function makeState(parts: AccessParts, project: Project, moveStore: MoveStore): AccessState {
  const findBlock = (fullName: string) => parts.lookUp(fullName)?.definition;
  const places = mapPlaces(project, findBlock);
  const stackNumbers = new Map(
    sortStacks(project.stacks).map((stack, index) => [stack.top, index + 1]),
  );
  return {
    ...parts,
    project,
    places,
    stackNumbers,
    moveStore,
    tree: { project, places, findBlock },
    reading: { project, findText: parts.findText, lookUp: parts.lookUp },
  };
}

// Any change ends move mode, because its spots were worked out for the old project.
function listenToProject(parts: AccessParts, moveStore: MoveStore): () => void {
  return parts.source.subscribe((update) => {
    // A new title changes no block, so move mode goes on.
    if (update.kind === 'renamed') return;
    if (moveStore.getState().move !== undefined) cancelMove({ ...parts, moveStore });
    if (update.kind !== 'changed') return;
    const { source, label } = update.change;
    if (source !== 'undo' && source !== 'redo') return;
    const words = parts.findText(source === 'undo' ? 'access.undid' : 'access.redid');
    // Step labels are text keys, like `editor.steps.move` (05 §4.5).
    parts.announcer.announce(fillWords(words, { label: parts.findText(label) }));
  });
}

function useProject(source: ProjectSource): Project {
  const subscribe = useCallback((listener: () => void) => source.subscribe(listener), [source]);
  const read = useCallback(() => source.read(), [source]);
  return useSyncExternalStore(subscribe, read);
}

/** Gives the workspace its keyboard and screen-reader layer. Wrap the drawn workspace in it once (08 §13.3, §14). */
export function AccessProvider({ parts, children }: { parts: AccessParts; children: ReactNode }) {
  const project = useProject(parts.source);
  const [moveStore] = useState(makeMoveStore);
  const focus = useStore(parts.view, (view) => view.focus);
  const treeElement = useRef<HTMLElement>(null);
  const hasFocusInside = useRef(false);
  const state = useMemo(() => makeState(parts, project, moveStore), [parts, project, moveStore]);
  useEffect(() => listenToProject(parts, moveStore), [parts, moveStore]);

  const firstBlock = findFirstBlock(project);
  const isFocusValid = focus !== undefined && state.places.has(focus.block);
  const firstFocus = firstBlock === undefined ? undefined : { block: firstBlock };
  const tabStop = isFocusValid ? focus : firstFocus;
  const value = { state, tabStop, treeElement, hasFocusInside };
  return <AccessContext value={value}>{children}</AccessContext>;
}

export function useAccess(): AccessContextValue {
  const value = useContext(AccessContext);
  if (value === undefined) throw new Error('Keyboard hooks need an AccessProvider around them');
  return value;
}
