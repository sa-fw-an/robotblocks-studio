import type { Program } from '@rbs/program';
import type { ProjectSource } from '../project-source';
import type { SaveState } from '../storage';
import type { Database } from './database';
import { projectWrites } from './project-store';

const QUIET_MS = 1000;
const LONGEST_WAIT_MS = 5000;

/** Saves the open project to browser storage shortly after every change. */
export type Autosave = {
  /** Saves now if anything is waiting. Call it before opening another project or reloading. */
  flush(): Promise<void>;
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

function isQuotaError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'QuotaExceededError';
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
    isWaiting: () => quietTimer !== undefined,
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

// Phones and tablets kill hidden tabs without warning.
function saveWhenPageHides(flush: () => Promise<void>): void {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void flush();
  });
  window.addEventListener('pagehide', () => {
    void flush();
  });
}

/** Starts autosave: 1 s after the last change, at least every 5 s while changes go on, and when the tab is hidden. */
export function startAutosave(parts: AutosaveParts): Autosave {
  const saveStates = makeSaveStates();
  const timers = makeSaveTimers(saveNow);

  function writeChangeTime(): void {
    parts.program.setModified(changeTime(parts.source.read().created));
  }

  // A failed write keeps the project safe in memory; the banner asks for a download.
  async function saveNow(): Promise<void> {
    timers.clear();
    saveStates.tell('saving');
    writeChangeTime();
    parts.program.setAppVersion(parts.appVersion);
    try {
      await parts.database.write(projectWrites(parts.program.save()));
    } catch (error) {
      saveStates.tell('failed');
      if (isQuotaError(error)) return;
      throw error;
    }
    saveStates.tell('saved');
  }

  function flush(): Promise<void> {
    return timers.isWaiting() ? saveNow() : Promise.resolve();
  }

  // Only edits are saved: opening or renaming a project must not change its last-changed time.
  parts.source.subscribe((update) => {
    if (update.kind !== 'changed') return;
    // At once, not only at the save, so Home shows a project as changed straight after its first edit.
    writeChangeTime();
    timers.schedule();
  });
  saveWhenPageHides(flush);
  return {
    flush,
    onSaveState: (listener) => saveStates.listen(listener),
  };
}
