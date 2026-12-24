import { useEffect, useState } from 'react';
import { readToken } from '../own-projects';
import { listDrafts } from '../draft-sync';
import { changeMine, isWaiting, RECENT_VERSIONS } from '../planet-memory';
import type { MyProject } from '../planet-memory';
import type { Version } from '../read-versions';
import { fetchVersions } from '../version-calls';
import { listMoments } from './moments';
import type { Moment } from './moments';
import type { Planet } from './use-planet';

/** A project's moments as Time travel shows them: loading, or loaded, maybe only from what this browser kept. */
export type LoadedMoments =
  { kind: 'loading' } | { kind: 'loaded'; moments: Moment[]; isKeptHere: boolean };

const isSameList = (first: readonly Version[], second: readonly Version[]) =>
  first.map((version) => version.sha).join() === second.map((version) => version.sha).join();

// The newest few are kept, so Time travel shows them offline; only a change is written, so this asks once.
function keepRecent(planet: Planet, target: MyProject, versions: Version[]): void {
  const recent = versions.slice(0, RECENT_VERSIONS);
  if (isSameList(recent, target.recent)) return;
  planet.state.remember((memory) =>
    changeMine(memory, target.repoName, (mine) => ({ ...mine, recent })),
  );
}

// Planet's versions, or what this browser kept when Planet can't be reached or the project waits to be made.
async function loadVersions(planet: Planet, target: MyProject) {
  if (isWaiting(target)) return { versions: target.recent, isKeptHere: true };
  const answer = await fetchVersions(planet.server, target.repoName, readToken(planet.state));
  if (!answer.isOk) return { versions: target.recent, isKeptHere: true };
  keepRecent(planet, target, answer.value);
  return { versions: answer.value, isKeptHere: false };
}

/** Loads a project's moments again after each task ends, so a saved moment shows at once. */
export function useMoments(planet: Planet, target: MyProject): LoadedMoments {
  const [loaded, setLoaded] = useState<LoadedMoments>({ kind: 'loading' });
  useEffect(() => {
    if (planet.isBusy) return;
    let isShown = true;
    const load = async () => {
      const drafts = await listDrafts(planet.state);
      const { versions, isKeptHere } = await loadVersions(planet, target);
      const own = drafts.filter((draft) => draft.repoName === target.repoName);
      if (isShown) setLoaded({ kind: 'loaded', moments: listMoments(versions, own), isKeptHere });
    };
    void load();
    return () => {
      isShown = false;
    };
    // Being made on Planet, a new place to be at, or a task that ended can each change the moments.
  }, [target.repoName, isWaiting(target), target.here, planet.isBusy]);
  return loaded;
}
