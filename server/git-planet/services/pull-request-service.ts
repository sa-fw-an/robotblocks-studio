import { fieldOf } from '../../json.ts';
import { getGitHost } from '../lib/choose-git-host.ts';
import type { GitHost, PullRequest } from '../lib/git-host.ts';
import { getRepoName } from '../lib/get-repo-name.ts';
import { getRepoJson } from '../lib/repo-file.ts';
import { inTurn } from '../lib/turns.ts';
import { countOffers } from './count-offers.ts';
import { checkOffer } from './offer-limits.ts';

// A fork's metaData.json says where it came from, like https://github.com/org/my-song.
async function findBaseRepo(host: GitHost, forkRepo: string): Promise<string> {
  const metadata = await getRepoJson(host, forkRepo, 'metaData.json', 'main');
  const forkedFromUrl = fieldOf(metadata, 'forkedFrom');
  if (typeof forkedFromUrl !== 'string' || forkedFromUrl === '') {
    throw new Error('This repository is not a fork, Cannot create a PR to base repo');
  }
  return getRepoName(forkedFromUrl);
}

async function makeBranchFromMain(host: GitHost, baseRepo: string): Promise<string> {
  const mainSha = await host.getBranchSha(baseRepo, 'main');
  const newBranch = `pr-from-fork-${Date.now()}`;
  await host.createBranch(baseRepo, newBranch, mainSha);
  return newBranch;
}

/** What an offer's text says before the name of the fork it comes from. */
export const OFFER_FROM = 'Automated PR to update projectData.json from fork ';

/** A fork's changed save, and who sends it, by username and caller group. */
type ForkOffer = { forkRepo: string; updatedProjectData: string; username: string; caller: string };
/** The same save as bytes, ready to write. */
type Offered = { forkRepo: string; save: Buffer };

// Puts the save on its new branch, and asks for it to be taken.
async function openOffer(host: GitHost, baseRepo: string, branch: string, offer: Offered) {
  const { save, forkRepo } = offer;
  const sha = await host.getFileSha(baseRepo, 'projectData.json', branch);
  await host.putFile(baseRepo, {
    path: 'projectData.json',
    message: 'Update projectData.json from fork',
    base64: save.toString('base64'),
    branch,
    sha,
  });
  return host.createPull(baseRepo, {
    title: 'Update projectData.json from fork',
    head: branch,
    base: 'main',
    body: `${OFFER_FROM}${forkRepo}`,
    bytes: save.length,
  });
}

/** Opens a pull request on the project a fork came from, which puts the fork's new save in its projectData.json. It takes
 * the place of an older one from the same fork. */
export async function createPRFromFork(offer: ForkOffer) {
  const { forkRepo, updatedProjectData, username, caller } = offer;
  const host = getGitHost();
  const baseRepo = await findBaseRepo(host, forkRepo);
  const save = Buffer.from(JSON.stringify(updatedProjectData));
  // One at a time per project, so offers sent together can't slip past the limits.
  return inTurn(`offers to ${baseRepo}`, async () => {
    const open = await host.listOpenPulls(baseRepo);
    const isOlder = ({ body }: PullRequest) => body === `${OFFER_FROM}${forkRepo}`;
    const others = open.filter((pull) => !isOlder(pull));
    checkOffer({ baseRepo, username, caller, bytes: save.length }, others);
    const newBranch = await makeBranchFromMain(host, baseRepo);
    const opened = await openOffer(host, baseRepo, newBranch, { save, forkRepo }).catch(
      async (error: unknown) => {
        // With no offer to close, nobody could remove the branch.
        await host.deleteBranch(baseRepo, newBranch);
        throw error;
      },
    );
    for (const { number } of open.filter(isOlder)) await host.closePull(baseRepo, number);
    await countOffers(baseRepo);
    return opened;
  });
}
