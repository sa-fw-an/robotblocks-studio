import { useEffect, useRef, useState } from 'react';
import { listProjects } from '../explore-calls';
import type { ListQuery, ListedPage } from '../explore-calls';
import type { Answer } from '../planet-request';
import type { SharedProject } from '../read-projects';
import type { Planet } from './use-planet';

type FoundList = {
  projects: SharedProject[];
  hasMore: boolean;
  isLoading: boolean;
  isKeptHere: boolean;
  // The text key that says why the newest ask failed.
  problem: string | null;
};

/** What Explore found so far, how many times it was asked again, and how to ask again or for the next page. */
export type Found = FoundList & { tries: number; tryAgain: () => void; showMore: () => void };

const LOADING: FoundList = {
  projects: [],
  hasMore: false,
  isLoading: true,
  isKeptHere: false,
  problem: null,
};

// Pages count from the newest, so a project shared while someone reads moves the rest down one,
// and the next page starts with one already shown. It is shown once.
function addNew(earlier: SharedProject[], page: SharedProject[]): SharedProject[] {
  const shown = new Set(earlier.map((project) => project.repoName));
  return [...earlier, ...page.filter((project) => !shown.has(project.repoName))];
}

function withAnswer(now: FoundList, answer: Answer<ListedPage>): FoundList {
  if (!answer.isOk) return { ...now, isLoading: false, problem: answer.problem };
  const { projects, hasMore, isKeptHere } = answer.value;
  return {
    projects: addNew(now.projects, projects),
    hasMore: hasMore && !isKeptHere,
    isLoading: false,
    isKeptHere,
    problem: null,
  };
}

/** When the server comes back, a list that failed or is an old one is asked for again. */
export function useServerBack(planet: Planet, isStale: boolean, tryAgain: () => void): void {
  useEffect(() => {
    if (!isStale) return undefined;
    let isWatching = false;
    const stop = planet.server.watchFeature('planet', (check) => {
      if (isWatching && check.isOn) tryAgain();
    });
    // It may call at once with how the server is now; only a change after that is news.
    isWatching = true;
    return stop;
  }, [isStale]);
}

/** The projects a query finds. A later page adds to the list; a new search starts it again. */
export function useFound(planet: Planet, query: ListQuery): Found {
  const [found, setFound] = useState(LOADING);
  const [tries, setTries] = useState(0);
  const latestAsk = useRef(0);
  const queryKey = JSON.stringify(query);
  // The page asked for belongs to its query, so another query starts at the first page again.
  const [asked, setAsked] = useState({ queryKey, page: 1 });
  const page = asked.queryKey === queryKey ? asked.page : 1;
  useEffect(() => {
    // Only the newest ask's answer is shown.
    latestAsk.current += 1;
    const ask = latestAsk.current;
    setFound((now) => (page === 1 ? LOADING : { ...now, isLoading: true }));
    void listProjects(planet.server, query, page).then((answer) => {
      if (ask !== latestAsk.current) return;
      setFound((now) => withAnswer(now, answer));
      // With no projects the problem takes the list's place; under a list, the status line says it.
      if (!answer.isOk && page > 1) planet.say(answer.problem);
    });
    // The query's words say everything that changes the answer.
  }, [queryKey, page, tries]);
  const tryAgain = () => {
    planet.hush();
    setTries((count) => count + 1);
  };
  useServerBack(planet, found.problem !== null || found.isKeptHere, tryAgain);
  const showMore = () => {
    setAsked({ queryKey, page: page + 1 });
  };
  return { ...found, tries, tryAgain, showMore };
}
