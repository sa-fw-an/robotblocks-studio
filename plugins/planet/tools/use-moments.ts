import { useEffect, useState } from 'react';
import { readToken } from '../own-projects';
import { listDrafts } from '../draft-sync';
import { changeMine, isWaiting, RECENT_VERSIONS } from '../planet-memory';
import type { MyProject } from '../planet-memory';
import type { Version } from '../read-versions';
import { fetchVersions } from '../version-calls';
import { textToSave } from '../save-text';
import { isSameWork } from '../same-work';
import { findHere, listMoments } from './moments';
import type { Moment } from './moments';
import type { Planet } from './use-planet';
import { saveOf } from './version-tasks';

/** A project's moments as Time travel shows them: loading, or loaded, maybe only from what this browser kept, with the text key for why Planet gave none. */
export type LoadedMoments =
  { kind: 'loading' } | { kind: 'loaded'; moments: Moment[]; problem: string | null };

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
  if (isWaiting(target)) return { versions: target.recent, isKeptHere: true, problem: null };
  const answer = await fetchVersions(planet.server, target.repoName, readToken(planet.state));
  if (!answer.isOk) return { versions: target.recent, isKeptHere: true, problem: answer.problem };
  keepRecent(planet, target, answer.value);
  return { versions: answer.value, isKeptHere: false, problem: null };
}

// After a reload nobody knows whether the open project has changed since its moment, so the two are compared.
async function noteIfUnchanged(planet: Planet, target: MyProject, moments: Moment[]) {
  const { api, state, parts } = planet;
  const open = api.program.read();
  if (target.project !== open.id || !state.hasUnsavedChanges(open)) return;
  const here = findHere(target.here, moments);
  if (here === null) return;
  const save = await saveOf(parts, target, here);
  const saveFile = save.isOk ? textToSave(save.value) : undefined;
  if (saveFile === undefined) return;
  const read = await api.files.readFile(saveFile);
  if ('project' in read && isSameWork(read.project, open)) state.markSaved(open);
}

/** Loads a project's moments again after each task ends, so a saved moment shows at once. */
export function useMoments(planet: Planet, target: MyProject): LoadedMoments {
  const [loaded, setLoaded] = useState<LoadedMoments>({ kind: 'loading' });
  useEffect(() => {
    if (planet.isBusy) return;
    let isShown = true;
    const load = async () => {
      const drafts = await listDrafts(planet.state);
      const { versions, isKeptHere, problem } = await loadVersions(planet, target);
      const own = drafts.filter((draft) => draft.repoName === target.repoName);
      const moments = listMoments(versions, own);
      if (!isKeptHere || own.length > 0) await noteIfUnchanged(planet, target, moments);
      if (isShown) setLoaded({ kind: 'loaded', moments, problem });
    };
    void load();
    return () => {
      isShown = false;
    };
    // Being made on Planet, a new place to be at, or a task that ended can each change the moments.
  }, [target.repoName, isWaiting(target), target.here, planet.isBusy]);
  return loaded;
}
