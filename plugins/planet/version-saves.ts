import type { Answer } from './planet-request';

// As many as Time travel shows at first. A save can be big, so older ones are let go.
const MOST_SAVES = 6;

/** The saves of the versions looked at last, so one that several parts need is fetched once. */
export type VersionSaves = {
  /** The save kept under this name, or the one `load` gives. One that failed is loaded again the next time. */
  read(name: string, load: () => Promise<Answer<string>>): Promise<Answer<string>>;
};

/** Makes an empty store of saves. A version never changes, so its save stays right for the page's life. */
export function makeVersionSaves(): VersionSaves {
  const saves = new Map<string, Promise<Answer<string>>>();
  const keep = (name: string, save: Promise<Answer<string>>) => {
    saves.delete(name);
    saves.set(name, save);
    const oldest = saves.keys().next();
    if (saves.size > MOST_SAVES && oldest.done !== true) saves.delete(oldest.value);
  };
  return {
    async read(name, load) {
      const save = saves.get(name) ?? load();
      keep(name, save);
      const answer = await save;
      if (!answer.isOk && saves.get(name) === save) saves.delete(name);
      return answer;
    },
  };
}
