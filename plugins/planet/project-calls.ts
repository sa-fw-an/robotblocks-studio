import type { ServerCheckService } from '../server-check/services';
import { askPlanet, checked } from './planet-request';
import type { Answer } from './planet-request';
import { readContent, readMade, readRemixed } from './read-versions';
import type { Remixed } from './read-versions';

/** A project of mine on Planet: its repo, and the token of my session, which lets me change it. */
export type Owned = { repoName: string; token: string };

/** What Track my project sends: the open project's save text, and its name, words and picture. */
export type NewProject = {
  repoName: string;
  title: string;
  description: string;
  tags: string[];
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

/** Makes a repo for a project, its first version, hidden from others. Gives back the repo's name. */
export async function makeProject(
  server: ServerCheckService,
  project: NewProject,
  token: string,
): Promise<Answer<string>> {
  const body = {
    repoName: project.repoName,
    projectName: project.title,
    description: project.description,
    theme: project.tags.join(','),
    projectData: project.save,
    ...(project.thumbnail === null ? {} : { thumbnail: project.thumbnail }),
  };
  return checked(
    await askPlanet(server, { path: '/create', method: 'POST', body, token }),
    readMade,
  );
}

/** Shows a project of mine on Planet, with the words and picture others see. */
export async function showProject(
  server: ServerCheckService,
  { repoName, token }: Owned,
  shown: Shown,
): Promise<Answer<true>> {
  const body = {
    repoName,
    projectName: shown.title,
    description: shown.description,
    tags: shown.tags,
    ...(shown.thumbnail === null ? {} : { thumbnail: shown.thumbnail }),
  };
  return checked(await askPlanet(server, { path: '/publish', method: 'POST', body, token }), done);
}

/** The words others see of a project of mine. */
export type Details = { title: string; description: string; tags: string[] };

/** Changes the words others see of a project of mine. A hidden one stays hidden. */
export async function changeDetails(
  server: ServerCheckService,
  { repoName, token }: Owned,
  { title, description, tags }: Details,
): Promise<Answer<true>> {
  const body = { repoName, projectName: title, description, tags };
  return checked(await askPlanet(server, { path: '/details', method: 'PUT', body, token }), done);
}

/** Deletes a project of mine from Planet for good, with every version. */
export async function deleteProject(
  server: ServerCheckService,
  { repoName, token }: Owned,
): Promise<Answer<true>> {
  const call = { path: '/delete', method: 'POST' as const, body: { repoName }, token };
  return checked(await askPlanet(server, call), done);
}

/** Hides a project of mine from Planet, so only its owner finds it. Showing it again shares it again. */
export async function hideProject(
  server: ServerCheckService,
  { repoName, token }: Owned,
): Promise<Answer<true>> {
  const body = { repoName, visible: false };
  const answer = await askPlanet(server, { path: '/toggleVisibility', method: 'PUT', body, token });
  return checked(answer, done);
}

/** Save this moment: a new version of a project of mine, a commit with the message given. */
export async function saveVersion(
  server: ServerCheckService,
  { repoName, token }: Owned,
  moment: { save: string; message: string },
): Promise<Answer<true>> {
  const body = {
    repoName,
    projectData: moment.save,
    commitMessage: moment.message,
  };
  return checked(await askPlanet(server, { path: '/edit', method: 'PUT', body, token }), done);
}

/** A remix: a new repo of my own, a fork of another project, with its save. With `withHistory`,
 * the new repo keeps every version of the original. */
export async function remixProject(
  server: ServerCheckService,
  source: { repoName: string; withHistory: boolean },
  token: string,
): Promise<Answer<Remixed>> {
  const call = source.withHistory
    ? { path: '/forkHistory', body: { sourceRepo: source.repoName } }
    : { path: '/fork', body: { repositoryName: source.repoName } };
  return checked(await askPlanet(server, { ...call, method: 'POST', token }), readRemixed);
}

/** A project's newest save text. */
export async function fetchSave(
  server: ServerCheckService,
  repoName: string,
): Promise<Answer<string>> {
  const path = `/getProjectData?repoName=${encodeURIComponent(repoName)}`;
  return checked(await askPlanet(server, { path }), readContent);
}
