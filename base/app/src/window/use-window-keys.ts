import { useEffect } from 'react';
import type { RefObject } from 'react';
import type { Announcer } from '../access/announcer';
import type { FindText } from '../find-text';
import type { ProjectSource } from '../project-source';
import { fillWords } from './language-files';
import type { RunEngine, RunSource } from './run-source';
import { focusNextSpace } from './space-focus';
import { findWindowKeyAction } from './window-keys';
import type { WindowKeyAction } from './window-keys';

/** What the window's shortcuts act on. */
export type WindowKeyParts = {
  run: RunSource;
  engine: RunEngine;
  project: ProjectSource;
  announcer: Pick<Announcer, 'announce'>;
  findText: FindText;
};

// Arriving in the workspace says how many blocks it holds, like "Workspace, 12 blocks" (09 §13.1).
// Other spaces are read by their name as they take focus.
function announceSpace(workspace: HTMLElement | undefined, parts: WindowKeyParts): void {
  if (workspace?.id !== 'rbs-workspace') return;
  const count = Object.keys(parts.project.read().blocks).length;
  const words = parts.findText(count === 1 ? 'window.spaceWithOneBlock' : 'window.spaceWithBlocks');
  const space = workspace.getAttribute('aria-label') ?? '';
  parts.announcer.announce(fillWords(words, { space, count }));
}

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
      announceSpace(focusNextSpace(root, 1), parts);
      return;
    case 'previousSpace':
      announceSpace(focusNextSpace(root, -1), parts);
  }
}

/** Listens on the whole page, so Stop and Undo work from anywhere, even with nothing focused (09 §5, §7.1). */
export function useWindowKeys(rootRef: RefObject<HTMLElement | null>, parts: WindowKeyParts): void {
  const { run, engine, project, announcer, findText } = parts;
  useEffect(() => {
    function hearKey(event: KeyboardEvent): void {
      const action = findWindowKeyAction(event);
      const root = rootRef.current;
      if (action === undefined || root === null) return;
      event.preventDefault();
      doAction(action, { run, engine, project, announcer, findText }, root);
    }
    document.addEventListener('keydown', hearKey);
    return () => {
      document.removeEventListener('keydown', hearKey);
    };
  }, [rootRef, run, engine, project, announcer, findText]);
}
