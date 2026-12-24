import type { Project } from '@rbs/plugin-api';
import { isSameWork } from './same-work';

/** The open project as it was, and the moment it was at then: a version's sha, a waiting draft's id, or null for the
 * newest. */
type Place = { project: Project; here: string | null };

// Enough for a long walk through Time travel; more would only fill the browser's memory.
const MOST_PLACES = 50;

/** The moments the open project has been at since it opened, so Undo and Redo bring back the right one. */
export type MomentPlaces = {
  note(project: Project, here: string | null): void;
  /** Notes a moment just saved. From now on it is the newest, so the places that meant the one before are forgotten. */
  noteSaved(project: Project, here: string | null): void;
  /** Where a project with the same work as this one last was, or undefined when it was never noted. */
  find(project: Project): Place | undefined;
  /** Forgets a waiting moment that was removed. */
  forgetMoment(here: string): void;
  forgetAll(): void;
};

/** Makes an empty list of places. */
export function makeMomentPlaces(): MomentPlaces {
  let places: Place[] = [];
  const note = (project: Project, here: string | null) => {
    places = [...places, { project, here }].slice(-MOST_PLACES);
  };
  return {
    note,
    noteSaved(project, here) {
      places = places.filter((place) => place.here !== null);
      note(project, here);
    },
    find: (project) => places.findLast((place) => isSameWork(place.project, project)),
    forgetMoment(here) {
      places = places.filter((place) => place.here !== here);
    },
    forgetAll() {
      places = [];
    },
  };
}
