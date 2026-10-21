import type { Kernel } from '@rbs/kernel';
import type { BlockId, EditStep, PlainObject, PlainValue, Project } from '@rbs/plugin-api';
import type { ChangedMessage, ChangeSource, Program } from '@rbs/program';

/** What happened to the project: an edit step, undo or redo changed it, a whole project was opened, or it got a new title (05 §5). */
export type ProjectUpdate =
  { kind: 'changed'; change: ChangedMessage } | { kind: 'opened' } | { kind: 'renamed' };

/** The App's one way to the project: read it, hear about changes, and change it only with edit steps (08 §3). */
export type ProjectSource = {
  /** The project now. Never change it: each edit step makes a new project object, so a view can compare. */
  read(): Project;
  /** Calls `listener` after every change, whoever made it. Gives back a function that stops listening. */
  subscribe(listener: (update: ProjectUpdate) => void): () => void;
  /** Applies one edit step. One user action, like a whole drag, is one step holding all its changes (05 §4.3). */
  apply(step: EditStep): void;
  undo(): void;
  redo(): void;
  canUndo(): boolean;
  canRedo(): boolean;
};

const CHANGE_SOURCES: readonly ChangeSource[] = ['user', 'tool', 'run', 'undo', 'redo'];

function isPlainObject(value: PlainValue | undefined): value is PlainObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isList(value: PlainValue | undefined): value is readonly PlainValue[] {
  return Array.isArray(value);
}

function readIds(data: PlainObject, field: string): BlockId[] {
  const ids = data[field];
  return isList(ids) ? ids.filter((id) => typeof id === 'string') : [];
}

// Messages carry plain data, so the change is read back field by field (05 §5).
function readChange(data: PlainValue): ChangedMessage {
  if (!isPlainObject(data)) throw new Error('program.changed carried no change');
  const source = CHANGE_SOURCES.find((known) => known === data.source);
  if (source === undefined) throw new Error(`program.changed has an unknown source`);
  return {
    label: typeof data.label === 'string' ? data.label : '',
    source,
    added: readIds(data, 'added'),
    removed: readIds(data, 'removed'),
    changed: readIds(data, 'changed'),
  };
}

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
    tellEveryone({ kind: 'changed', change: readChange(message.data) });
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
    canUndo: () => program.canUndo(),
    canRedo: () => program.canRedo(),
  };
}
