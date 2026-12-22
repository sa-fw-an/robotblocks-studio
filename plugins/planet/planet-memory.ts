import { isList, isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import type { Version } from './read-versions';

/** The project a remix came from, so it can say who made the first one. */
export type Credit = { repoName: string; title: string };

/** A project this browser tracks on Planet, with the secret owner key that lets it change it. */
export type MyProject = {
  // The repo's name. While it waits to be made, it is a waiting name that starts with `waiting-`.
  repoName: string;
  title: string;
  // Null while the project waits to be made on Planet, offline.
  ownerKey: string | null;
  // The id of the project here that it tracks, so Save this moment knows where to save; null when none.
  project: string | null;
  remixedFrom: Credit | null;
  // Shown to everyone on Planet, or only found here.
  isShown: boolean;
  // The version the open project is at, a sha or a waiting draft's id; null at the newest.
  here: string | null;
  // The newest few versions last seen, so Time travel shows something offline.
  recent: Version[];
};

/** What Planet keeps in this browser, never in the project. */
export type PlanetMemory = {
  mine: MyProject[];
  // This browser's anonymous id, so each like counts once.
  userId: string;
  liked: string[];
  reported: string[];
  hasSeenTutorial: boolean;
  // When each open project was last replaced by another under the same id, as an ISO date and time.
  replaced: Record<string, string>;
};

/** What Planet keeps before anything is tracked. The id is made on first use. */
export const EMPTY_MEMORY: PlanetMemory = {
  mine: [],
  userId: '',
  liked: [],
  reported: [],
  hasSeenTutorial: false,
  replaced: {},
};

/** How many versions Time travel keeps to show offline. */
export const RECENT_VERSIONS = 3;

function textOf(value: PlainValue | undefined): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

function textsOf(value: PlainValue | undefined): string[] {
  return isList(value) ? value.filter((item) => typeof item === 'string') : [];
}

function textsByName(value: PlainValue | undefined): Record<string, string> {
  if (value === undefined || !isPlainObject(value)) return {};
  const texts: Record<string, string> = {};
  for (const [name, item] of Object.entries(value)) {
    if (typeof item === 'string') texts[name] = item;
  }
  return texts;
}

function readCredit(value: PlainValue | undefined): Credit | null {
  if (value === undefined || !isPlainObject(value)) return null;
  const repoName = textOf(value.repoName);
  const title = textOf(value.title);
  return repoName === undefined || title === undefined ? null : { repoName, title };
}

function readVersion(value: PlainValue): Version | undefined {
  if (!isPlainObject(value)) return undefined;
  const { sha, message, created } = value;
  if (typeof sha !== 'string' || typeof message !== 'string') return undefined;
  return { sha, message, created: textOf(created) ?? '' };
}

// A project kept before Planet used repos has no `repoName`: its server is gone, so it is left out.
function readMyProject(value: PlainValue): MyProject | undefined {
  if (!isPlainObject(value)) return undefined;
  const repoName = textOf(value.repoName);
  const title = textOf(value.title);
  if (repoName === undefined || title === undefined) return undefined;
  const recent = isList(value.recent) ? value.recent.map(readVersion) : [];
  return {
    repoName,
    title,
    ownerKey: textOf(value.ownerKey) ?? null,
    project: textOf(value.project) ?? null,
    remixedFrom: readCredit(value.remixedFrom),
    isShown: value.isShown === true,
    here: textOf(value.here) ?? null,
    recent: recent.filter((version) => version !== undefined),
  };
}

/** What Planet kept in this browser last time, checked, since browser storage can hold anything. */
export function readMemory(saved: PlainValue | undefined): PlanetMemory {
  if (saved === undefined || !isPlainObject(saved)) return EMPTY_MEMORY;
  const mine = isList(saved.mine) ? saved.mine.map(readMyProject) : [];
  return {
    mine: mine.filter((project) => project !== undefined),
    userId: textOf(saved.userId) ?? '',
    liked: textsOf(saved.liked),
    reported: textsOf(saved.reported),
    hasSeenTutorial: saved.hasSeenTutorial === true,
    replaced: textsByName(saved.replaced),
  };
}

/** The project of mine that tracks the project open here, if any. */
export function findTracked(memory: PlanetMemory, openProjectId: string): MyProject | undefined {
  return memory.mine.find((mine) => mine.project === openProjectId);
}

/** Memory with one project of mine changed, found by its repo's name. */
export function changeMine(
  memory: PlanetMemory,
  repoName: string,
  change: (mine: MyProject) => MyProject,
): PlanetMemory {
  const mine = memory.mine.map((each) => (each.repoName === repoName ? change(each) : each));
  return { ...memory, mine };
}

// Memory with no project of mine tracking this open project any more.
function untrack(memory: PlanetMemory, openProjectId: string): PlanetMemory {
  const mine = memory.mine.map((each) =>
    each.project === openProjectId ? { ...each, project: null } : each,
  );
  return { ...memory, mine };
}

/** Memory after another project took the open one's place under the same id: nothing of mine tracks it. */
export function afterReplace(memory: PlanetMemory, openProjectId: string): PlanetMemory {
  const replaced = { ...memory.replaced, [openProjectId]: new Date().toISOString() };
  return { ...untrack(memory, openProjectId), replaced };
}

/** Memory after a save point made at `made` came back. One from before a Replace holds the old project. */
export function afterRestore(memory: PlanetMemory, openProjectId: string, made: string) {
  const replacedAt = memory.replaced[openProjectId];
  const isFromBefore = replacedAt !== undefined && made <= replacedAt;
  return isFromBefore ? afterReplace(memory, openProjectId) : memory;
}

/** Memory with a new project of mine first. A project here tracks only one of mine, so an older link goes. */
export function addMine(memory: PlanetMemory, added: MyProject): PlanetMemory {
  const freed = added.project === null ? memory : untrack(memory, added.project);
  const others = freed.mine.filter((each) => each.repoName !== added.repoName);
  return { ...memory, mine: [added, ...others] };
}

/** A new project of mine with nothing saved about it yet but its name, key and the project it tracks. */
export function newMine(
  made: { repoName: string; title: string; ownerKey: string | null },
  project: string | null,
  remixedFrom: Credit | null = null,
): MyProject {
  return { ...made, project, remixedFrom, isShown: false, here: null, recent: [] };
}
