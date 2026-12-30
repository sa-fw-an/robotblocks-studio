import type { Database } from './database';
import { isQuotaError } from './disk-full';
import { projectWrites, readProjectText, summaryOf } from './project-store';

/** Keeps a project's text at once, for the moment a page goes away: a database write may never finish then. */
export type LastMomentCopies = {
  /** Gives false when the browser has no room for the copy, or allows none. */
  keep(projectId: string, projectText: string): boolean;
  forget(projectId: string): void;
  /** Puts the copies left by pages that went away in the database, unless it has newer work. Call it at start. */
  store(database: Database): Promise<void>;
};

async function storeOne(database: Database, projectText: string): Promise<void> {
  const copy = summaryOf(projectText);
  if (copy === undefined) return;
  const stored = summaryOf((await readProjectText(database, copy.id)) ?? '{}');
  // A new name keeps the time of the last change, so with the same time the copy is still the newest.
  if (stored === undefined || copy.modified >= stored.modified) {
    await database.write(projectWrites(projectText));
  }
}

/** The copies of the app at this address: `storageName` is its database's name. */
export function makeLastMomentCopies(storageName: string): LastMomentCopies {
  const start = `${storageName}:unsaved:`;
  return {
    keep(projectId, projectText) {
      try {
        localStorage.setItem(start + projectId, projectText);
        return true;
      } catch {
        return false;
      }
    },
    forget(projectId) {
      localStorage.removeItem(start + projectId);
    },
    async store(database) {
      const names = Object.keys(localStorage).filter((name) => name.startsWith(start));
      for (const name of names) {
        try {
          await storeOne(database, localStorage.getItem(name) ?? '{}');
          localStorage.removeItem(name);
        } catch (error) {
          // With no room in the database the copy stays, for a start that has some.
          if (!isQuotaError(error)) throw error;
        }
      }
    },
  };
}
