import type { ServerCheckService } from '../server-check/services';
import { askPlanet, checked } from './planet-request';
import type { Answer } from './planet-request';
import { readContent, readMade, readRemixed } from './read-versions';
import type { Made, Remixed } from './read-versions';

/** A project of mine on Planet: its repo, and the secret owner key that lets this browser change it. */
export type Owned = { repoName: string; ownerKey: string };

/** What Track my project sends: the open project's save text, and its name, words and picture. */
export type NewProject = {
  repoName: string;
  title: string;
  description: string;
  tags: string[];
  maker: string;
  save: string;
  thumbnail: string | null;
};

/** What Share on Planet sends: the words others see, and a new picture of the stage. */
export type Shown = {
  title: string;
  description: string;
  tags: string[];
  thumbnail: string | null;
};

const done = (): true => true;

/** Makes a repo for a project, its first version, hidden from others. Gives back its name and owner key. */
export async function makeProject(
  server: ServerCheckService,
  project: NewProject,
): Promise<Answer<Made>> {
  const body = {
    repoName: project.repoName,
    projectName: project.title,
    description: project.description,
    theme: project.tags.join(','),
    creatorName: project.maker,
    projectData: project.save,
    ...(project.thumbnail === null ? {} : { thumbnail: project.thumbnail }),
  };
  return checked(await askPlanet(server, { path: '/create', method: 'POST', body }), readMade);
}

/** Shows a project of mine on Planet, with the words and picture others see. */
export async function showProject(
  server: ServerCheckService,
  mine: Owned,
  shown: Shown,
): Promise<Answer<true>> {
  const body = {
    repoName: mine.repoName,
    key: mine.ownerKey,
    projectName: shown.title,
    description: shown.description,
    tags: shown.tags,
    ...(shown.thumbnail === null ? {} : { thumbnail: shown.thumbnail }),
  };
  return checked(await askPlanet(server, { path: '/publish', method: 'POST', body }), done);
}

/** Hides a project of mine from Planet, so only its owner finds it. Showing it again shares it again. */
export async function hideProject(server: ServerCheckService, mine: Owned): Promise<Answer<true>> {
  const body = { repoName: mine.repoName, key: mine.ownerKey, visible: false };
  const answer = await askPlanet(server, { path: '/toggleVisibility', method: 'PUT', body });
  return checked(answer, done);
}

/** Save this moment: a new version of a project of mine, a commit with the message given. */
export async function saveVersion(
  server: ServerCheckService,
  mine: Owned,
  moment: { save: string; message: string },
): Promise<Answer<true>> {
  const body = {
    repoName: mine.repoName,
    key: mine.ownerKey,
    projectData: moment.save,
    commitMessage: moment.message,
  };
  return checked(await askPlanet(server, { path: '/edit', method: 'PUT', body }), done);
}

/** A remix: a new repo of my own, a fork of another project, with a new owner key and its save. With
 * `withHistory`, the new repo keeps every version of the original. */
export async function remixProject(
  server: ServerCheckService,
  source: { repoName: string; maker: string; withHistory: boolean },
): Promise<Answer<Remixed>> {
  const call = source.withHistory
    ? { path: '/forkHistory', body: { sourceRepo: source.repoName, creatorName: source.maker } }
    : { path: '/fork', body: { repositoryName: source.repoName, creatorName: source.maker } };
  return checked(await askPlanet(server, { ...call, method: 'POST' }), readRemixed);
}

/** A project's newest save text. */
export async function fetchSave(
  server: ServerCheckService,
  repoName: string,
): Promise<Answer<string>> {
  const path = `/getProjectData?repoName=${encodeURIComponent(repoName)}`;
  return checked(await askPlanet(server, { path }), readContent);
}
