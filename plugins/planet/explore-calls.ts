import type { ServerCheckService } from '../server-check/services';
import { findKeptList, keepList } from './browse-cache';
import { askPlanet, checked, fetchPlanet, isWithoutPlanet } from './planet-request';
import type { Answer } from './planet-request';
import { readLikes, readProjectPage, readTagManifest } from './read-projects';
import type { ProjectPage, TagChoice } from './read-projects';

/** The orders Explore can list in, as the server names them. */
export const ORDERS = ['createdAt', 'likes', 'downloads', 'projectName'] as const;

/** An order Explore lists in: newest, most liked, most downloaded, or by name. */
type Order = (typeof ORDERS)[number];

/** What a list asks for: words to search, one maker's username or '' for everyone's, one tag, and the order. */
export type ListQuery = { text: string; maker: string; tag: string; order: Order };

// Enough cards for a few rows on a wide window; the server gives at most 50.
const PAGE_SIZE = 24;

function listPath({ text, maker, tag, order }: ListQuery, page: number): string {
  const search = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
  // A search finds the best matches first, so it has no order or tag of its own.
  if (text.trim() !== '') {
    search.set('q', text.trim());
    return `/search?${search.toString()}`;
  }
  // A maker's projects come newest first.
  if (maker !== '') return `/maker/${encodeURIComponent(maker)}?${search.toString()}`;
  search.set('sort', order);
  if (tag !== '') search.set('topic', tag);
  return `/allRepos?${search.toString()}`;
}

/** A page of projects, and whether it is what this browser kept because Planet can't be reached. */
export type ListedPage = ProjectPage & { isKeptHere: boolean };

function listed(answer: Answer<unknown>, isKeptHere: boolean): Answer<ListedPage> {
  const page = checked(answer, readProjectPage);
  return page.isOk ? { isOk: true, value: { ...page.value, isKeptHere } } : page;
}

/** One page of the projects shown on Planet, from 1. When Planet can't be reached, the first page as last seen here.
 * With no server that has Planet, no projects: opening one could not work. */
export async function listProjects(
  server: ServerCheckService,
  query: ListQuery,
  page: number,
): Promise<Answer<ListedPage>> {
  const answer = await askPlanet(server, { path: listPath(query, page) });
  if (answer.isOk) {
    if (page === 1) keepList(query, answer.value);
    return listed(answer, false);
  }
  if (isWithoutPlanet(answer.problem)) return answer;
  const kept = page === 1 ? findKeptList(query) : undefined;
  if (kept === undefined) return answer;
  const keptPage = listed({ isOk: true, value: kept }, true);
  // An empty page kept from before says nothing, so the reason shows instead.
  return keptPage.isOk && keptPage.value.projects.length === 0 ? answer : keptPage;
}

/** The most used tags of the projects on Planet, most used first. */
export async function listTags(server: ServerCheckService): Promise<Answer<TagChoice[]>> {
  return checked(await askPlanet(server, { path: '/tagManifest' }), readTagManifest);
}

/** Likes or unlikes a project for this browser's anonymous id. Gives back how many like it now. */
export async function likeProject(
  server: ServerCheckService,
  like: { repoName: string; userId: string; like: boolean },
): Promise<Answer<number>> {
  return checked(await askPlanet(server, { path: '/like', method: 'POST', body: like }), readLikes);
}

/** Reports a project as unkind or unsafe, with why. */
export async function reportProject(
  server: ServerCheckService,
  report: { repoName: string; description: string },
): Promise<Answer<true>> {
  const answer = await askPlanet(server, { path: '/report', method: 'POST', body: report });
  return checked(answer, () => true);
}

/** A project's picture as bytes, or the text key that says why there is none. One not shared needs its maker's token. */
export async function fetchThumbnail(
  server: ServerCheckService,
  repoName: string,
  token?: string,
): Promise<Answer<Blob>> {
  const answer = await fetchPlanet(server, {
    path: `/thumbnail/${encodeURIComponent(repoName)}`,
    token,
    // Asked again each time, since a project shared again may have a new picture.
    cache: 'no-cache',
  });
  if (!answer.isOk) return answer;
  const picture = await answer.value.blob();
  // Only a picture becomes one: an answer of another type is never shown.
  if (!picture.type.startsWith('image/')) return { isOk: false, problem: 'problems.other' };
  return { isOk: true, value: picture };
}

/** A project's repo as a zip file. */
export async function fetchZip(
  server: ServerCheckService,
  repoName: string,
  token?: string,
): Promise<Answer<Blob>> {
  const answer = await fetchPlanet(server, {
    path: `/download/${encodeURIComponent(repoName)}`,
    token,
  });
  if (!answer.isOk) return answer;
  return { isOk: true, value: await answer.value.blob() };
}
