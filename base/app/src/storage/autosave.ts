import type { Program } from '@rbs/program';
import type { ProjectSource } from '../project-source';
import type { SaveState } from '../storage';
import type { Database } from './database';
import { isQuotaError, unlessDiskFull } from './disk-full';
import type { LastMomentCopies } from './last-moment-copy';
import { projectWrites } from './project-store';

const QUIET_MS = 1000;
const LONGEST_WAIT_MS = 5000;

/** Saves the open project to browser storage shortly after every change. */
export type Autosave = {
  /** Saves now if a change is not stored yet, and rejects if it can't. Call it before opening another project or reloading. */
  flush(): Promise<void>;
  /** The same, but a full disk doesn't reject. Only for when the open project stays in memory. */
  saveInBackground(): Promise<void>;
  /** Stores the whole open project now, changed or not, like after it opens or gets a new name. Rejects if it can't. */
  saveAll(): Promise<void>;
  /** Lets go of a change that is not stored yet: its project is being deleted. */
  dropWaitingChange(): void;
  /** Whether the open project is stored now, as `onSaveState` said last. */
  readSaveState(): SaveState;
  /** True while a change here is not stored yet. */
  hasWaitingChange(): boolean;
  onSaveState(listener: (state: SaveState) => void): () => void;
};

export type AutosaveParts = {
  database: Database;
  source: ProjectSource;
  program: Pick<Program, 'save' | 'setModified' | 'setAppVersion'>;
  appVersion: string;
  // The copies of a change made just before the page goes away.
  copies: Pick<LastMomentCopies, 'keep' | 'forget'>;
};

// Never the very time the project was made, as that would say it is still untouched.
function changeTime(created: string): string {
  const now = new Date();
  if (now.toISOString() !== created) return now.toISOString();
  return new Date(now.getTime() + 1).toISOString();
}

function makeSaveStates() {
  const listeners = new Set<(state: SaveState) => void>();
  let lastState: SaveState = 'saved';
  return {
    read: () => lastState,
    tell(state: SaveState): void {
      lastState = state;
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
    tryAgainLater(): void {
      longestTimer ??= setTimeout(() => void save(), LONGEST_WAIT_MS);
    },
  };
}

// Phones and tablets kill hidden tabs without warning. A window that loses the focus stays visible, but its project may
// be open in the window the user goes to. A save may not finish once the page is gone, so a copy is kept at once too.
function saveWhenPageIsLeft(save: () => Promise<void>, keepCopy: () => boolean): void {
  const leave = () => {
    keepCopy();
    void save();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') leave();
  });
  window.addEventListener('pagehide', leave);
  window.addEventListener('blur', () => void save());
}

// A page that can keep its work never asks.
function askBeforeLosingWork(canLoseWork: () => boolean): void {
  window.addEventListener('beforeunload', (event) => {
    if (canLoseWork()) event.preventDefault();
  });
}

// Counts the changes made and the ones stored: a change is stored only once its write has worked, so a failed or
// unfinished save is written again.
function makeChangeCount() {
  let made = 0;
  let stored = 0;
  return {
    read: () => made,
    add(): void {
      made += 1;
    },
    setStored(count: number): void {
      stored = count;
    },
    isWaiting: () => stored !== made,
  };
}

// Writes the open project to the database, or to a copy as the page goes away.
function makeSaver(parts: AutosaveParts, changes: ReturnType<typeof makeChangeCount>) {
  const { program, source, copies } = parts;
  let hasNewEdit = false;
  function writeChangeTime(): void {
    program.setModified(changeTime(source.read().created));
  }
  return {
    markEdit(): void {
      // At once, not only at the save, so Home shows a project as changed straight after its first edit.
      writeChangeTime();
      hasNewEdit = true;
      changes.add();
    },
    async store(): Promise<void> {
      const savedCount = changes.read();
      // Opening or renaming a project must not change its last-changed time.
      if (hasNewEdit) writeChangeTime();
      hasNewEdit = false;
      program.setAppVersion(parts.appVersion);
      await parts.database.write(projectWrites(program.save()));
      changes.setStored(savedCount);
      if (!changes.isWaiting()) copies.forget(source.read().id);
    },
    // True when the waiting change, if any, is safe should the page go away now.
    keepCopy(): boolean {
      if (!changes.isWaiting()) return true;
      program.setAppVersion(parts.appVersion);
      return copies.keep(source.read().id, program.save());
    },
    drop(): void {
      changes.setStored(changes.read());
      hasNewEdit = false;
      copies.forget(source.read().id);
    },
  };
}

/** Starts autosave: 1 s after the last change, at least every 5 s while changes go on, and when the tab is left. */
export function startAutosave(parts: AutosaveParts): Autosave {
  const saveStates = makeSaveStates();
  const changes = makeChangeCount();
  const saver = makeSaver(parts, changes);
  const saveInBackground = () => unlessDiskFull(flush());
  const timers = makeSaveTimers(saveInBackground);

  async function saveNow(): Promise<void> {
    timers.clear();
    // While the disk stays full, each new try leaves "Not saved" in place.
    if (saveStates.read() !== 'failed') saveStates.tell('saving');
    try {
      await saver.store();
    } catch (error) {
      saveStates.tell('failed');
      if (isQuotaError(error)) timers.tryAgainLater();
      throw error;
    }
    saveStates.tell('saved');
  }
  async function flush(): Promise<void> {
    if (changes.isWaiting()) await saveNow();
  }

  parts.source.subscribe((update) => {
    if (update.kind !== 'changed') return;
    saver.markEdit();
    timers.schedule();
  });
  saveWhenPageIsLeft(saveInBackground, () => saver.keepCopy());
  askBeforeLosingWork(() => !saver.keepCopy() || saveStates.read() === 'failed');
  return {
    flush,
    saveInBackground,
    async saveAll() {
      changes.add();
      await saveNow();
    },
    dropWaitingChange() {
      timers.clear();
      saver.drop();
      if (saveStates.read() === 'failed') saveStates.tell('saved');
    },
    readSaveState: saveStates.read,
    hasWaitingChange: changes.isWaiting,
    onSaveState: (listener) => saveStates.listen(listener),
  };
}
