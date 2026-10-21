import type { Program } from '@rbs/program';
import type { ProjectSource } from '../project-source';
import type { SaveState } from '../storage';
import type { Database } from './database';
import { projectWrites } from './project-store';

// Timing from 10 §7.2.
const QUIET_MS = 1000;
const LONGEST_WAIT_MS = 5000;

/** Saves the open project to browser storage shortly after every change (10 §7.2). */
export type Autosave = {
  /** Saves now if anything is waiting. Call it before opening another project or reloading (10 §6.2). */
  flush(): Promise<void>;
  onSaveState(listener: (state: SaveState) => void): () => void;
  stop(): void;
};

export type AutosaveParts = {
  database: Database;
  source: ProjectSource;
  program: Pick<Program, 'save' | 'setModified'>;
};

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

// Phones and tablets kill hidden tabs without warning (10 §7.2).
function saveWhenPageHides(flush: () => Promise<void>): () => void {
  function saveWhenHidden(): void {
    if (document.visibilityState === 'hidden') void flush();
  }
  function saveOnPageHide(): void {
    void flush();
  }
  document.addEventListener('visibilitychange', saveWhenHidden);
  window.addEventListener('pagehide', saveOnPageHide);
  return () => {
    document.removeEventListener('visibilitychange', saveWhenHidden);
    window.removeEventListener('pagehide', saveOnPageHide);
  };
}

/** Starts autosave: 1 s after the last change, at least every 5 s while changes go on, and when the tab is hidden. */
export function startAutosave(parts: AutosaveParts): Autosave {
  const saveStates = makeSaveStates();
  const timers = makeSaveTimers(saveNow);

  // A failed write keeps the project safe in memory; the banner asks for a download (10 §7.4).
  async function saveNow(): Promise<void> {
    timers.clear();
    saveStates.tell('saving');
    parts.program.setModified(new Date().toISOString());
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
  const stopListening = parts.source.subscribe((update) => {
    if (update.kind === 'changed') timers.schedule();
  });
  const stopPageListeners = saveWhenPageHides(flush);
  return {
    flush,
    onSaveState: (listener) => saveStates.listen(listener),
    stop() {
      timers.clear();
      stopListening();
      stopPageListeners();
    },
  };
}
