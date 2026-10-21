import { useEffect } from 'react';
import type { RefObject } from 'react';
import type { ProjectSource } from '../project-source';
import type { RunEngine, RunSource } from './run-source';
import { focusNextSpace } from './space-focus';
import { findWindowKeyAction } from './window-keys';
import type { WindowKeyAction } from './window-keys';

/** What the window's shortcuts act on. */
export type WindowKeyParts = { run: RunSource; engine: RunEngine; project: ProjectSource };

function doAction(action: WindowKeyAction, parts: WindowKeyParts, root: HTMLElement): void {
  switch (action) {
    case 'playOrStop':
      if (parts.run.read().status === 'stopped') void parts.run.play();
      else parts.engine.stop();
      return;
    case 'play':
      void parts.run.play();
      return;
    case 'stop':
      parts.engine.stop();
      return;
    case 'undo':
      parts.project.undo();
      return;
    case 'redo':
      parts.project.redo();
      return;
    case 'nextSpace':
      focusNextSpace(root, 1);
      return;
    case 'previousSpace':
      focusNextSpace(root, -1);
  }
}

/** Listens on the whole page, so Stop and Undo work from anywhere, even with nothing focused (09 §5, §7.1). */
export function useWindowKeys(rootRef: RefObject<HTMLElement | null>, parts: WindowKeyParts): void {
  const { run, engine, project } = parts;
  useEffect(() => {
    function hearKey(event: KeyboardEvent): void {
      const action = findWindowKeyAction(event);
      const root = rootRef.current;
      if (action === undefined || root === null) return;
      event.preventDefault();
      doAction(action, { run, engine, project }, root);
    }
    document.addEventListener('keydown', hearKey);
    return () => {
      document.removeEventListener('keydown', hearKey);
    };
  }, [rootRef, run, engine, project]);
}
