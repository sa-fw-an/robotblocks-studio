import type { Kernel } from '@rbs/kernel';
import type { EditStep, Project } from '@rbs/plugin-api';
import type { ChangedMessage, Program } from '@rbs/program';

/** What happened to the project: an edit step, undo or redo changed it, a whole project was opened, or it got a new title. */
export type ProjectUpdate =
  { kind: 'changed'; change: ChangedMessage } | { kind: 'opened' } | { kind: 'renamed' };

/** The App's one way to the project: read it, hear about changes, and change it only with edit steps. */
export type ProjectSource = {
  /** The project now. Never change it: each edit step makes a new project object, so a view can compare. */
  read(): Project;
  /** Calls `listener` after every change, whoever made it. Gives back a function that stops listening. */
  subscribe(listener: (update: ProjectUpdate) => void): () => void;
  /** Applies one edit step. One user action, like a whole drag, is one step holding all its changes. */
  apply(step: EditStep): void;
  undo(): void;
  redo(): void;
  /** Starts a visit to a tool. The function it gives back joins the visit's steps with this label into one undo step. */
  startVisit(label: string): () => void;
  canUndo(): boolean;
  canRedo(): boolean;
};

/** Joins the Program and the Kernel's messages into the one project source the App's parts share. */
export function connectProgram(
  program: Program,
  messages: Pick<Kernel['messages'], 'on'>,
): ProjectSource {
  const listeners = new Set<(update: ProjectUpdate) => void>();
  function tellEveryone(update: ProjectUpdate): void {
    for (const listener of listeners) listener(update);
  }
  messages.on('program.changed', (message) => {
    // Only the Program can send program.changed, and it always sends a ChangedMessage.
    tellEveryone({ kind: 'changed', change: message.data as ChangedMessage });
  });
  messages.on('program.opened', () => {
    tellEveryone({ kind: 'opened' });
  });
  messages.on('program.titleChanged', () => {
    tellEveryone({ kind: 'renamed' });
  });
  return {
    read: () => program.read(),
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    apply: (step) => {
      program.apply(step);
    },
    undo: () => {
      program.undo();
    },
    redo: () => {
      program.redo();
    },
    startVisit: (label) => program.startVisit(label),
    canUndo: () => program.canUndo(),
    canRedo: () => program.canRedo(),
  };
}
