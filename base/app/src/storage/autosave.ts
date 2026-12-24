import type { Program } from '@rbs/program';
import type { ProjectSource } from '../project-source';
import type { SaveState } from '../storage';
import type { Database } from './database';
import { projectWrites } from './project-store';

const QUIET_MS = 1000;
const LONGEST_WAIT_MS = 5000;

/** Saves the open project to browser storage shortly after every change. */
export type Autosave = {
  /** Saves now if a change is not stored yet, and rejects if it can't. Call it before opening another project or reloading. */
  flush(): Promise<void>;
  /** The same, but a full disk doesn't reject. Only for when the open project stays in memory. */
  saveInBackground(): Promise<void>;
  /** True while a change here is not stored yet. */
  hasWaitingChange(): boolean;
  onSaveState(listener: (state: SaveState) => void): () => void;
};

export type AutosaveParts = {
  database: Database;
  source: ProjectSource;
  program: Pick<Program, 'save' | 'setModified' | 'setAppVersion'>;
  appVersion: string;
};

// Never the very time the project was made, as that would say it is still untouched.
function changeTime(created: string): string {
  const now = new Date();
  if (now.toISOString() !== created) return now.toISOString();
  return new Date(now.getTime() + 1).toISOString();
}

/** True when a write failed because the browser's storage is full. */
export function isQuotaError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'QuotaExceededError';
}

// A full disk is told by the save state: the notification offers a download.
async function unlessDiskFull(saving: Promise<void>): Promise<void> {
  try {
    await saving;
  } catch (error) {
    if (!isQuotaError(error)) throw error;
  }
}

function makeSaveStates() {
  const listeners = new Set<(state: SaveState) => void>();
  return {
    tell(state: SaveState): void {
      for (const listener of listeners) listener(state);
    },
    listen(listener: (state: SaveState) => void): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

type Timer = ReturnType<typeof setTimeout>;

function makeSaveTimers(save: () => Promise<void>) {
  let quietTimer: Timer | undefined;
  let longestTimer: Timer | undefined;
  return {
    clear(): void {
      clearTimeout(quietTimer);
      clearTimeout(longestTimer);
      quietTimer = undefined;
      longestTimer = undefined;
    },
    schedule(): void {
      clearTimeout(quietTimer);
      quietTimer = setTimeout(() => void save(), QUIET_MS);
      longestTimer ??= setTimeout(() => void save(), LONGEST_WAIT_MS);
    },
  };
}

// Phones and tablets kill hidden tabs without warning. A window that loses the focus stays visible, but its project may
// be open in the window the user goes to.
function saveWhenPageIsLeft(save: () => Promise<void>): void {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void save();
  });
  window.addEventListener('pagehide', () => void save());
  window.addEventListener('blur', () => void save());
}

function writeChangeTime({ program, source }: AutosaveParts): void {
  program.setModified(changeTime(source.read().created));
}

/** Starts autosave: 1 s after the last change, at least every 5 s while changes go on, and when the tab is left. */
export function startAutosave(parts: AutosaveParts): Autosave {
  const saveStates = makeSaveStates();
  const saveInBackground = () => unlessDiskFull(flush());
  const timers = makeSaveTimers(saveInBackground);
  let changeCount = 0;
  let storedChangeCount = 0;

  async function saveNow(): Promise<void> {
    timers.clear();
    const savedChangeCount = changeCount;
    saveStates.tell('saving');
    writeChangeTime(parts);
    parts.program.setAppVersion(parts.appVersion);
    try {
      await parts.database.write(projectWrites(parts.program.save()));
    } catch (error) {
      saveStates.tell('failed');
      throw error;
    }
    storedChangeCount = savedChangeCount;
    saveStates.tell('saved');
  }

  // A change counts as stored only once its write has worked, so a failed or unfinished save is written again.
  const hasWaitingChange = () => storedChangeCount !== changeCount;
  async function flush(): Promise<void> {
    if (hasWaitingChange()) await saveNow();
  }

  // Only edits are saved: opening or renaming a project must not change its last-changed time.
  parts.source.subscribe((update) => {
    if (update.kind !== 'changed') return;
    // At once, not only at the save, so Home shows a project as changed straight after its first edit.
    writeChangeTime(parts);
    changeCount += 1;
    timers.schedule();
  });
  saveWhenPageIsLeft(saveInBackground);
  return {
    flush,
    saveInBackground,
    hasWaitingChange,
    onSaveState: (listener) => saveStates.listen(listener),
  };
}
