import type { PluginApi } from '@rbs/plugin-api';
import type { MyProject } from '../planet-memory';
import type { Offer } from '../read-versions';
import { saveToText, textToSave } from '../save-text';
import { closeOffer, makeBranch, offerChanges } from '../version-calls';
import { openAndWatch, openSaveFile, trackIfMine, withOwned } from './task-parts';
import type { TaskParts } from './task-parts';

/** A branch name GitHub takes: letters, numbers, dashes and dots, with no spaces. */
export function branchNameFor(typed: string): string {
  return typed
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '');
}

/** Make a branch: a second line of versions of a project of mine, from its newest version. */
export async function branchTask(parts: TaskParts, target: MyProject, typed: string) {
  const name = branchNameFor(typed);
  if (name === '') return 'problems.badInput';
  return withOwned(parts, target, async (owned) => {
    const answer = await makeBranch(parts.server, owned, name);
    return answer.isOk ? 'done.branched' : answer.problem;
  });
}

/** Offer my changes: asks the project a remix of mine came from to take the open project, as a pull request. */
export async function offerTask(parts: TaskParts, target: MyProject) {
  const save = saveToText(await parts.api.files.saveFile());
  return withOwned(parts, target, async (owned) => {
    const answer = await offerChanges(parts.server, owned, save);
    return answer.isOk ? 'done.offered' : answer.problem;
  });
}

/** What an offer is called: the title of the remix it comes from, or plain words when nobody named it. */
export function offerName(api: PluginApi, offer: Offer): string {
  return offer.title === '' ? api.text.find('offers.fromRemix') : offer.title;
}

/** Opens a change someone offered to a project of mine, the way Open a file… does. The open project is then that project
 * with their changes, not saved yet, so Save this moment takes them. */
export async function openOfferTask(parts: TaskParts, target: MyProject, offer: Offer) {
  const { api, planet } = parts;
  const { problem, isReplaced } = await openAndWatch(api, () =>
    openSaveFile(api, textToSave(offer.save), offerName(api, offer)),
  );
  if (isReplaced) {
    trackIfMine(parts, target.repoName, target.here);
    planet.markUnsaved();
  }
  return problem ?? 'done.offerOpened';
}

/** Turns down a change someone offered to a project of mine. */
export async function closeOfferTask(parts: TaskParts, target: MyProject, offer: Offer) {
  return withOwned(parts, target, async (owned) => {
    const answer = await closeOffer(parts.server, owned, offer.number);
    return answer.isOk ? 'done.offerClosed' : answer.problem;
  });
}
