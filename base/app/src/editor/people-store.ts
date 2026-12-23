import type { ShownPerson, WorkspacePlace } from '@rbs/plugin-api';

/** Where the other people are, for the workspace to draw, and who hears where this app's own pointer is. */
export type PeopleStore = {
  showPeople: (people: readonly ShownPerson[]) => void;
  read: () => readonly ShownPerson[];
  /** Calls `listener` after every change of the people. Gives back a function that stops listening. */
  subscribe: (listener: () => void) => () => void;
  /** Calls `report` with each new place of this app's own. Gives back a function that stops. */
  watchPlace: (report: (place: WorkspacePlace | null) => void) => () => void;
  /** False while nobody asks for this app's place, so nothing needs to be measured. */
  isWatched: () => boolean;
  reportPlace: (place: WorkspacePlace | null) => void;
};

// Adds a listener, and gives back a function that takes it out again.
function listen<Listener>(listeners: Set<Listener>, listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Makes the store with nobody in it. */
export function makePeopleStore(): PeopleStore {
  let shown: readonly ShownPerson[] = [];
  const listeners = new Set<() => void>();
  const reports = new Set<(place: WorkspacePlace | null) => void>();
  return {
    showPeople: (people) => {
      shown = people;
      for (const listener of listeners) listener();
    },
    read: () => shown,
    subscribe: (listener) => listen(listeners, listener),
    watchPlace: (report) => listen(reports, report),
    isWatched: () => reports.size > 0,
    reportPlace: (place) => {
      for (const report of reports) report(place);
    },
  };
}
