import { useEffect } from 'react';
import type { RefObject } from 'react';
import type { Kernel } from '@rbs/kernel';
import type { Announcer } from '../access/announcer';
import type { FindText } from '../find-text';
import type { ProjectSource } from '../project-source';
import { fillWords } from './language-files';
import type { RunEngine, RunSource } from './run-source';
import { togglePaletteBar } from './palette-bar-shown';
import { focusNextSpace } from './space-focus';
import type { UserSettings } from './user-settings';
import { findWindowKeyAction, isKeyForPlugins } from './window-keys';
import type { WindowKeyAction } from './window-keys';

/** What the window's shortcuts act on. */
export type WindowKeyParts = {
  run: RunSource;
  engine: RunEngine;
  project: ProjectSource;
  announcer: Pick<Announcer, 'announce'>;
  findText: FindText;
  // Keys nothing else used go to plugins as base messages, like a sensors plugin's key blocks (11 §6.3).
  messages: Pick<Kernel['messages'], 'send'>;
  userSettings: Pick<UserSettings, 'read' | 'change'>;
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

// Focus in the bar would be lost as it hides, so it goes to the bar's button, which stays.
function hideOrShowPalettes(parts: WindowKeyParts, root: HTMLElement): void {
  const bar = root.querySelector('#rbs-palette-bar');
  if (bar?.contains(document.activeElement)) {
    bar.querySelector<HTMLElement>('.rbs-palette-fold')?.focus();
  }
  togglePaletteBar(parts.userSettings);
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
      return;
    case 'togglePalettes':
      hideOrShowPalettes(parts, root);
  }
}

// A key nothing else used is news for plugins; they turn it into a trigger at the horizon (06 §6.1).
function tellPlugins(event: KeyboardEvent, parts: WindowKeyParts, name: string): void {
  if (!isKeyForPlugins(event)) return;
  parts.messages.send(name, { key: event.key, code: event.code });
}

/** Listens on the whole page, so Stop and Undo work from anywhere, even with nothing focused (09 §5, §7.1). */
export function useWindowKeys(rootRef: RefObject<HTMLElement | null>, parts: WindowKeyParts): void {
  const { run, engine, project, announcer, findText, messages, userSettings } = parts;
  useEffect(() => {
    const keyParts = { run, engine, project, announcer, findText, messages, userSettings };
    function hearKey(event: KeyboardEvent): void {
      const action = findWindowKeyAction(event);
      const root = rootRef.current;
      if (root === null) return;
      if (action === undefined) {
        tellPlugins(event, keyParts, 'app.keyPressed');
        return;
      }
      event.preventDefault();
      doAction(action, keyParts, root);
    }
    function hearKeyUp(event: KeyboardEvent): void {
      tellPlugins(event, keyParts, 'app.keyReleased');
    }
    document.addEventListener('keydown', hearKey);
    document.addEventListener('keyup', hearKeyUp);
    return () => {
      document.removeEventListener('keydown', hearKey);
      document.removeEventListener('keyup', hearKeyUp);
    };
  }, [rootRef, run, engine, project, announcer, findText, messages, userSettings]);
}
