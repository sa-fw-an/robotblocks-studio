import type { ServerCheckService } from '../server-check/services';
import { askPlanet, checked } from './planet-request';
import type { Answer } from './planet-request';
import type { Owned } from './project-calls';
import { readCommits, readOffers, readSaveAt } from './read-versions';
import type { Offer, Version } from './read-versions';

/** A project's saved versions, newest first. As with each read here, one not shared answers only its maker's token. */
export async function fetchVersions(
  server: ServerCheckService,
  repoName: string,
  token?: string,
): Promise<Answer<Version[]>> {
  const path = `/commitHistory?repoName=${encodeURIComponent(repoName)}`;
  return checked(await askPlanet(server, { path, token }), readCommits);
}

/** The save text of one saved version. */
export async function fetchSaveAt(
  server: ServerCheckService,
  version: { repoName: string; sha: string },
  token?: string,
): Promise<Answer<string>> {
  const search = new URLSearchParams({ repoName: version.repoName, sha: version.sha });
  const path = `/getProjectDataAtCommit?${search.toString()}`;
  return checked(await askPlanet(server, { path, token }), readSaveAt);
}

/** Makes a branch, a second line of versions, from the newest version of a project of mine. */
export async function makeBranch(
  server: ServerCheckService,
  { repoName, token }: Owned,
  branchName: string,
): Promise<Answer<true>> {
  const body = {
    repoName,
    branchName,
    branchedFrom: 'main',
  };
  const answer = await askPlanet(server, { path: '/createBranch', method: 'POST', body, token });
  return checked(answer, () => true);
}

/** Offers my remix's save to the project it came from, as a pull request its owner can take. */
export async function offerChanges(
  server: ServerCheckService,
  { repoName, token }: Owned,
  save: string,
): Promise<Answer<true>> {
  const body = { forkRepo: repoName, updatedProjectData: save };
  const answer = await askPlanet(server, { path: '/create-pr', method: 'POST', body, token });
  return checked(answer, () => true);
}

/** Turns down a change someone offered to a project of mine. Its maker keeps their remix. */
export async function closeOffer(
  server: ServerCheckService,
  { repoName, token }: Owned,
  number: number,
): Promise<Answer<true>> {
  const body = { repoName, number };
  const answer = await askPlanet(server, { path: '/closePR', method: 'POST', body, token });
  return checked(answer, () => true);
}

/** The changes others offered to a project and that wait for its owner. */
export async function fetchOffers(
  server: ServerCheckService,
  repoName: string,
  token?: string,
): Promise<Answer<Offer[]>> {
  const path = `/openPR?repo=${encodeURIComponent(repoName)}`;
  return checked(await askPlanet(server, { path, token }), readOffers);
}
