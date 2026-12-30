import type { PluginApi } from '@rbs/plugin-api';
import { changeMine } from '../planet-memory';
import type { MyProject } from '../planet-memory';
import type { Offer } from '../read-versions';
import { saveToText, textToSave } from '../save-text';
import { closeOffer, offerChanges } from '../version-calls';
import { openAndWatch, openSaveFile, trackIfMine, withOwned } from './task-parts';
import type { TaskParts } from './task-parts';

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
    planet.remember((memory) =>
      changeMine(memory, target.repoName, (mine) => ({ ...mine, taking: offer.number })),
    );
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
