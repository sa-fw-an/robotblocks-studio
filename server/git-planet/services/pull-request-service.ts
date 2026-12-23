import { fieldOf } from '../../json.ts';
import { getGitHost } from '../lib/choose-git-host.ts';
import type { GitHost } from '../lib/git-host.ts';
import { httpError } from '../lib/http-error.ts';
import { getRepoName } from '../lib/get-repo-name.ts';
import { getRepoJson } from '../lib/repo-file.ts';

// Anyone may fork and offer, so a project keeps only so many offers waiting.
const MOST_OPEN_OFFERS = 30;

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

/** Opens a pull request on the project a fork came from, which puts the fork's new save in its projectData.json. */
export async function createPRFromFork({
  forkRepo,
  updatedProjectData,
}: {
  forkRepo: string;
  updatedProjectData: unknown;
}) {
  const host = getGitHost();
  const baseRepo = await findBaseRepo(host, forkRepo);
  if ((await host.listOpenPulls(baseRepo)).length >= MOST_OPEN_OFFERS) {
    throw httpError(429, 'too-many-offers');
  }
  const newBranch = await makeBranchFromMain(host, baseRepo);
  const baseFile = await host.getFile(baseRepo, 'projectData.json', newBranch);
  await host.putFile(baseRepo, {
    path: 'projectData.json',
    message: 'Update projectData.json from fork',
    base64: Buffer.from(JSON.stringify(updatedProjectData)).toString('base64'),
    branch: newBranch,
    sha: baseFile.sha,
  });
  return host.createPull(baseRepo, {
    title: 'Update projectData.json from fork',
    head: newBranch,
    base: 'main',
    body: `Automated PR to update projectData.json from fork ${forkRepo}`,
  });
}
