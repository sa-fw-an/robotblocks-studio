import { useEffect, useState } from 'react';
import { useSeen } from '@rbs/plugin-api';
import { readToken } from '../own-projects';
import { fetchThumbnail } from '../explore-calls';
import type { MyProject } from '../planet-memory';
import type { MomentLook } from '../planet-state';
import { textToSave } from '../save-text';
import { makeThumbnail } from '../thumbnail';
import type { Moment } from './moments';
import { idOf } from './moments';
import type { TaskParts } from './task-parts';
import { saveOf } from './version-tasks';

// A look holds a whole project, so only the ones seen last are kept.
const MOST_LOOKS = 60;

// Each picture is made once and kept by its name, so scrolling back never asks again. One that failed is made again
// the next time it shows.
function keep<Value>(
  store: Map<string, Promise<Value | null>>,
  name: string,
  make: () => Promise<Value | null>,
): Promise<Value | null> {
  const kept = store.get(name);
  if (kept !== undefined) return kept;
  const made = make();
  store.set(name, made);
  const forget = () => store.delete(name);
  made.then((picture) => {
    if (picture === null) forget();
  }, forget);
  return made;
}

function keepLook(
  looks: Map<string, Promise<MomentLook | null>>,
  name: string,
  make: () => Promise<MomentLook | null>,
): Promise<MomentLook | null> {
  const look = keep(looks, name, make);
  const oldest = looks.keys().next();
  if (looks.size > MOST_LOOKS && oldest.done !== true) looks.delete(oldest.value);
  return look;
}

// The page may only show pictures from itself, so the server's picture is shown from a blob: address.
async function fetchProjectPicture(parts: TaskParts, repoName: string): Promise<string | null> {
  const answer = await fetchThumbnail(parts.server, repoName, readToken(parts.planet));
  return answer.isOk ? URL.createObjectURL(answer.value) : null;
}

// A version has no picture of its own on Planet, so it is drawn here from its save, like Share's picture.
async function drawMoment(
  parts: TaskParts,
  target: MyProject,
  moment: Moment,
): Promise<MomentLook | null> {
  const save = await saveOf(parts, target, moment);
  const saveFile = save.isOk ? textToSave(save.value) : undefined;
  if (saveFile === undefined) return null;
  const read = await parts.api.files.readFile(saveFile);
  if (!('project' in read)) return null;
  return { stage: await makeThumbnail(parts.api, read.project), project: read.project };
}

/** What `make` gives, made again only when `name` changes: undefined while it is made, null when it fails. */
export function usePromised<Value>(make: () => Promise<Value | null | undefined>, name: string) {
  const [made, setMade] = useState<Value | null | undefined>(undefined);
  useEffect(() => {
    let isShown = true;
    void make().then(
      (value) => {
        if (isShown) setMade(value);
      },
      () => {
        if (isShown) setMade(null);
      },
    );
    return () => {
      isShown = false;
    };
    // The value changes only with its name; `make` is a new function on every draw.
  }, [name]);
  return made;
}

/** The name a project's picture is kept under. */
export function projectPictureName(repoName: string): string {
  return `project:${repoName}`;
}

/** A project's picture on Planet as an address to show, fetched once `place` comes near the view: undefined until then,
 * null when it has none. */
export function useProjectPicture(parts: TaskParts, repoName: string, hasPicture: boolean) {
  const { place, isSeen } = useSeen();
  const name = projectPictureName(repoName);
  const make = () => {
    if (!hasPicture) return Promise.resolve(null);
    if (!isSeen) return Promise.resolve(undefined);
    return keep(parts.planet.pictures, name, () => fetchProjectPicture(parts, repoName));
  };
  return { place, src: usePromised(make, `${name}:${String(hasPicture)}:${String(isSeen)}`) };
}

/** How one moment of a project of mine looks, from its save, drawn once it is seen: undefined until then, null when it can't be. */
export function useMomentLook(
  parts: TaskParts,
  target: MyProject,
  moment: Moment,
  isSeen: boolean,
) {
  const name = `${target.repoName}:${idOf(moment)}`;
  const make = () =>
    isSeen
      ? keepLook(parts.planet.momentLooks, name, () => drawMoment(parts, target, moment))
      : Promise.resolve(undefined);
  return usePromised(make, `${name}:${String(isSeen)}`);
}
