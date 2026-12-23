import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import type { Kernel } from '@rbs/kernel';
import type { Announcer } from '../access/announcer';
import type { FindText } from '../find-text';
import type { ProjectSource } from '../project-source';
import type { FileActions } from '../storage/index';
import { fillWords } from './language-files';
import { useLayoutSize } from './layout-size';
import type { LayoutSize } from './layout-size';
import type { RunEngine, RunSource } from './run-source';
import { togglePaletteBar } from './palette-bar-shown';
import { focusNextSpace } from './space-focus';
import { findPluginShortcut } from './plugin-shortcuts';
import { growOrShrinkStage, leaveFullStage } from './stage-grow';
import type { UserSettings } from './user-settings';
import { findWindowKeyAction, isKeyForPlugins, isSpaceForProgram } from './window-keys';
import type { WindowKeyAction } from './window-keys';

/** What the window's shortcuts act on. */
export type WindowKeyParts = {
  run: RunSource;
  engine: RunEngine;
  project: ProjectSource;
  announcer: Pick<Announcer, 'announce'>;
  findText: FindText;
  // Keys nothing else used go to plugins as base messages, like a sensors plugin's key blocks.
  messages: Pick<Kernel['messages'], 'send'>;
  userSettings: Pick<UserSettings, 'read' | 'change'>;
  files: Pick<FileActions, 'save' | 'open'>;
  // Plugins' Alt shortcuts, each run with its own plugin's api.
  kernel: Pick<Kernel, 'registry' | 'apiFor'>;
  // A shortcut that saves with an exporter, by full name, downloads the file as Export does.
  exportWith: (exporter: string) => void;
  hideOrShowBlocks: () => void;
};

// Arriving in the workspace says how many blocks it holds, like "Workspace, 12 blocks".
// Other spaces are read by their name as they take focus.
function announceSpace(workspace: HTMLElement | undefined, parts: WindowKeyParts): void {
  if (workspace?.id !== 'rbs-workspace') return;
  const count = Object.keys(parts.project.read().blocks).length;
  const words = parts.findText(count === 1 ? 'window.spaceWithOneBlock' : 'window.spaceWithBlocks');
  const space = workspace.getAttribute('aria-label') ?? '';
  parts.announcer.announce(fillWords(words, { space, count }));
}

function playOrStop(parts: WindowKeyParts): void {
  if (parts.run.read().status === 'stopped') void parts.run.play();
  else parts.engine.stop();
}

function isFileAction(action: WindowKeyAction): action is 'save' | 'open' {
  return action === 'save' || action === 'open';
}

// Ctrl/Cmd+S writes back to the project's own file when it has one, like Download a file in the project menu.
function doFileAction(action: 'save' | 'open', files: WindowKeyParts['files']): void {
  if (action === 'save') files.save('save');
  else files.open();
}

// The stage remembers its size for each layout, so Shift Space changes the one shown now.
type KeyParts = WindowKeyParts & { layoutSize: LayoutSize };

type ViewAction = 'togglePalettes' | 'growOrShrinkStage' | 'hideOrShowBlocks';

// The keys that change what shows, not the project or the run.
function isViewAction(action: WindowKeyAction): action is ViewAction {
  return (
    action === 'togglePalettes' || action === 'growOrShrinkStage' || action === 'hideOrShowBlocks'
  );
}

function doViewAction(action: ViewAction, parts: KeyParts): void {
  // Focus in the panel moves to the rail's button that shows it again (rail/use-side-panel.ts).
  if (action === 'togglePalettes') togglePaletteBar(parts.userSettings);
  else if (action === 'hideOrShowBlocks') parts.hideOrShowBlocks();
  else growOrShrinkStage(parts.userSettings, parts.layoutSize);
}

type RunAction = 'playOrStop' | 'play' | 'stop' | 'escape';

// The keys that start or stop the run.
function isRunAction(action: WindowKeyAction): action is RunAction {
  return action === 'playOrStop' || action === 'play' || action === 'stop' || action === 'escape';
}

function doRunAction(action: RunAction, parts: KeyParts): void {
  if (action === 'playOrStop') playOrStop(parts);
  else if (action === 'play') void parts.run.play();
  else if (action === 'stop') parts.engine.stop();
  // Escape leaves a full-screen stage first, wherever focus is, as the stage's own Escape does.
  else if (!leaveFullStage(parts.userSettings, parts.layoutSize)) parts.engine.stop();
}

function doAction(action: WindowKeyAction, parts: KeyParts, root: HTMLElement): void {
  if (isFileAction(action)) {
    doFileAction(action, parts.files);
    return;
  }
  if (isViewAction(action)) {
    doViewAction(action, parts);
    return;
  }
  if (isRunAction(action)) {
    doRunAction(action, parts);
    return;
  }
  switch (action) {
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

// A key nothing else used is news for plugins; they turn it into a trigger at the horizon.
function tellPlugins(event: KeyboardEvent, parts: WindowKeyParts, name: string): void {
  if (!isKeyForPlugins(event)) return;
  parts.messages.send(name, { key: event.key, code: event.code });
}

// A plugin's shortcut runs instead of telling plugins about the key, so a program never also hears it.
function hearPluginKey(event: KeyboardEvent, parts: KeyParts): void {
  const usable = findPluginShortcut(event, parts.kernel.registry.shortcuts);
  if (usable === undefined) {
    tellPlugins(event, parts, 'app.keyPressed');
    return;
  }
  event.preventDefault();
  const { shortcut, plugin } = usable;
  if ('exporter' in shortcut) parts.exportWith(`${plugin}.${shortcut.exporter}`);
  else shortcut.run(parts.kernel.apiFor(plugin));
}

function hearKey(event: KeyboardEvent, parts: KeyParts, root: HTMLElement): void {
  if (isSpaceForProgram(event, parts.run.isReadingKeys)) {
    tellPlugins(event, parts, 'app.keyPressed');
    // Also keeps a focused Play button from pressing, which would start the run again.
    event.preventDefault();
    return;
  }
  const action = findWindowKeyAction(event);
  if (action === undefined) {
    hearPluginKey(event, parts);
    return;
  }
  event.preventDefault();
  doAction(action, parts, root);
}

/** Listens on the whole page, so Stop and Undo work from anywhere, even with nothing focused, but not from behind Settings or a dialog. */
export function useWindowKeys(rootRef: RefObject<HTMLElement | null>, parts: WindowKeyParts): void {
  const layoutSize = useLayoutSize();
  // Each key press reads the newest parts, so the page listeners are added only once.
  const latest = useRef<KeyParts>({ ...parts, layoutSize });
  useEffect(() => {
    latest.current = { ...parts, layoutSize };
  });
  useEffect(() => {
    function hearKeyDown(event: KeyboardEvent): void {
      // Inert while Settings or a dialog covers the window: its shortcuts wait too.
      if (rootRef.current === null || rootRef.current.inert) return;
      hearKey(event, latest.current, rootRef.current);
    }
    function hearKeyUp(event: KeyboardEvent): void {
      tellPlugins(event, latest.current, 'app.keyReleased');
    }
    document.addEventListener('keydown', hearKeyDown);
    document.addEventListener('keyup', hearKeyUp);
    return () => {
      document.removeEventListener('keydown', hearKeyDown);
      document.removeEventListener('keyup', hearKeyUp);
    };
  }, [rootRef]);
}
