import type { Draft } from '../offline-drafts';
import { isSameProject, isStart } from '../read-versions';
import type { Version } from '../read-versions';

/** One stop on Time travel's path: a version saved on Planet, or a draft that waits to go there. */
export type Moment =
  | { kind: 'version'; version: Version }
  | { kind: 'draft'; draft: Extract<Draft, { kind: 'version' }> };

/** The moment's id: a version's sha, or a draft's id. */
export function idOf(moment: Moment): string {
  return moment.kind === 'version' ? moment.version.sha : moment.draft.id;
}

/** What the moment says changed, as saved. */
export function messageOf(moment: Moment): string {
  return moment.kind === 'version' ? moment.version.message : moment.draft.message;
}

/** When the moment was saved, as an ISO time. */
export function createdOf(moment: Moment): string {
  return moment.kind === 'version' ? moment.version.created : moment.draft.created;
}

// A new repo starts with one commit for each of its first files; only the oldest of them is shown, as its start.
function withOneStart(versions: readonly Version[]): Version[] {
  const oldestStart = versions.findLast(isStart);
  return versions.filter((version) => !isStart(version) || version === oldestStart);
}

/** A project's moments, newest first: its drafts waiting offline, then its versions on Planet. A version
 * that changed only its picture or where it came from is not a moment the learner saved, so it is left out. */
export function listMoments(versions: readonly Version[], drafts: readonly Draft[]): Moment[] {
  const shown = withOneStart(versions).filter((version) => !isSameProject(version));
  const waiting = drafts
    .filter((draft) => draft.kind === 'version')
    .toReversed()
    .map((draft): Moment => ({ kind: 'draft', draft }));
  return [...waiting, ...shown.map((version): Moment => ({ kind: 'version', version }))];
}

/** The moment the open project is at: the one gone back to, or else the newest on Planet. */
export function findHere(here: string | null, moments: readonly Moment[]): Moment | null {
  if (here !== null) return moments.find((moment) => idOf(moment) === here) ?? null;
  return moments.find((moment) => moment.kind === 'version') ?? null;
}
