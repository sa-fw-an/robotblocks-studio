import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { listProjects } from '../explore-calls';
import type { ListQuery } from '../explore-calls';
import type { SharedProject } from '../read-projects';
import { EmptyState, LoadingCards } from './empty-state';
import { ExploreFilters } from './explore-filters';
import { ProjectCard } from './project-card';
import type { Planet } from './use-planet';

/** What Explore asks for as it opens: the newest projects, every tag. */
export const FIRST_QUERY: ListQuery = { text: '', tag: '', order: 'createdAt', page: 1 };

type Found = {
  projects: SharedProject[];
  hasMore: boolean;
  isLoading: boolean;
  isKeptHere: boolean;
};

// Pages count from the newest, so a project shared while someone reads moves the rest down one,
// and the next page starts with one already shown. It is shown once.
function addNew(earlier: SharedProject[], page: SharedProject[]): SharedProject[] {
  const shown = new Set(earlier.map((project) => project.repoName));
  return [...earlier, ...page.filter((project) => !shown.has(project.repoName))];
}

// A later page adds to the list; a new search starts it again. Only the newest ask's answer is shown.
function useFound(planet: Planet, query: ListQuery): Found {
  const [found, setFound] = useState<Found>({
    projects: [],
    hasMore: false,
    isLoading: true,
    isKeptHere: false,
  });
  const latestAsk = useRef(0);
  const queryKey = JSON.stringify(query);
  useEffect(() => {
    latestAsk.current += 1;
    const ask = latestAsk.current;
    if (query.page === 1)
      setFound({ projects: [], hasMore: false, isLoading: true, isKeptHere: false });
    else setFound((now) => ({ ...now, isLoading: true }));
    void listProjects(planet.server, query).then((answer) => {
      if (ask !== latestAsk.current) return;
      if (!answer.isOk) {
        setFound((now) => ({ ...now, isLoading: false }));
        planet.say(answer.problem);
        return;
      }
      setFound((now) => ({
        projects: addNew(query.page === 1 ? [] : now.projects, answer.value.projects),
        hasMore: answer.value.hasMore && !answer.value.isKeptHere,
        isLoading: false,
        isKeptHere: answer.value.isKeptHere,
      }));
    });
    // The query's words say everything that changes the answer.
  }, [queryKey]);
  return found;
}

type ExploreProps = {
  planet: Planet;
  query: ListQuery;
  search: (query: ListQuery) => void;
  show: (project: SharedProject) => void;
};

function FoundProjects({
  planet,
  found,
  show,
}: Pick<ExploreProps, 'planet' | 'show'> & { found: Found }) {
  const find = (key: string) => planet.api.text.find(`find.${key}`);
  if (found.isLoading && found.projects.length === 0)
    return <LoadingCards label={find('loading')} />;
  if (found.projects.length === 0) {
    return <EmptyState icon="search" title={find('emptyTitle')} text={find('emptyText')} />;
  }
  return (
    <ul className="planet-grid">
      {found.projects.map((project) => (
        <ProjectCard
          key={project.repoName}
          planet={planet}
          project={project}
          show={() => {
            show(project);
          }}
        />
      ))}
    </ul>
  );
}

/** Explore: what everyone shares, by tag and order or by search words. A card opens the project up close. */
export function Explore({ planet, query, search, show }: ExploreProps): ReactNode {
  const found = useFound(planet, query);
  return (
    <div className="planet-explore">
      <ExploreFilters planet={planet} query={query} search={search} />
      {found.isKeptHere && <p className="planet-note">{planet.api.text.find('find.keptHere')}</p>}
      <FoundProjects planet={planet} found={found} show={show} />
      {found.hasMore && (
        <button
          type="button"
          className="planet-button planet-more"
          disabled={found.isLoading}
          onClick={() => {
            search({ ...query, page: query.page + 1 });
          }}
        >
          {planet.api.text.find('find.more')}
        </button>
      )}
    </div>
  );
}
