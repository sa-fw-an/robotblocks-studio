import { useEffect, useRef } from 'react';
import type { ReactNode, RefObject } from 'react';
import type { ListQuery } from '../explore-calls';
import { isWithoutPlanet } from '../planet-request';
import type { SharedProject } from '../read-projects';
import { EmptyState, LoadingCards } from './empty-state';
import { ExploreFilters } from './explore-filters';
import { ExploreProblem } from './explore-problem';
import { MakerPlaylists } from './maker-playlists';
import { ProjectCard } from './project-card';
import { useFound } from './use-found';
import type { Found } from './use-found';
import type { Planet } from './use-planet';

/** What Explore asks for as it opens: the newest projects, every tag. */
export const FIRST_QUERY: ListQuery = { text: '', maker: '', tag: '', order: 'createdAt' };

type ExploreProps = {
  planet: Planet;
  query: ListQuery;
  search: (query: ListQuery) => void;
  show: (project: SharedProject) => void;
};

// A search or a tag may match nothing; with neither, nobody has shared a project yet.
function NoProjects({ planet, query }: Pick<ExploreProps, 'planet' | 'query'>): ReactNode {
  const find = (key: string) => planet.api.text.find(`find.${key}`);
  if (query.maker !== '') {
    return <EmptyState icon="people" title={find('emptyTitle')} text={find('makerEmpty')} />;
  }
  const isFiltered = query.text.trim() !== '' || query.tag !== '';
  if (isFiltered) {
    return <EmptyState icon="search" title={find('emptyTitle')} text={find('emptyText')} />;
  }
  return <EmptyState icon="globe" title={find('firstTitle')} text={find('firstText')} />;
}

type FoundProps = ExploreProps & { found: Found; grid: RefObject<HTMLUListElement | null> };

// Show more moves down or goes away, so the focus goes to the first project it brought.
function useFocusOnNew({ projects, isLoading }: Found) {
  const count = projects.length;
  const grid = useRef<HTMLUListElement>(null);
  const shownBefore = useRef<number | null>(null);
  useEffect(() => {
    if (isLoading) return;
    const firstNew = shownBefore.current;
    shownBefore.current = null;
    // Someone who moved on while it loaded keeps their place.
    const hasMovedOn =
      document.activeElement?.matches('input, a, button:not(.planet-more)') === true;
    if (firstNew === null || hasMovedOn) return;
    grid.current?.children[firstNew]?.querySelector('button')?.focus();
  }, [isLoading]);
  const markShown = () => {
    shownBefore.current = count;
  };
  return { grid, markShown };
}

function FoundProjects({ planet, query, search, found, show, grid }: FoundProps): ReactNode {
  if (found.projects.length === 0) {
    if (found.isLoading) return <LoadingCards label={planet.api.text.find('find.loading')} />;
    if (found.problem !== null) {
      return (
        <ExploreProblem
          planet={planet}
          problem={found.problem}
          failedTitle="find.failedTitle"
          tryAgain={found.tryAgain}
        />
      );
    }
    return <NoProjects planet={planet} query={query} />;
  }
  return (
    <ul ref={grid} className="planet-grid">
      {found.projects.map((project) => (
        <ProjectCard
          key={project.repoName}
          planet={planet}
          project={project}
          show={() => {
            show(project);
          }}
          showMaker={(maker) => {
            search({ ...FIRST_QUERY, maker });
          }}
        />
      ))}
    </ul>
  );
}

/** Explore: what everyone shares, by tag and order or by search words. A card opens the project up close. */
export function Explore({ planet, query, search, show }: ExploreProps): ReactNode {
  const found = useFound(planet, query);
  const { grid, markShown } = useFocusOnNew(found);
  const canFilter = found.problem === null || !isWithoutPlanet(found.problem);
  return (
    <div className="planet-explore">
      {planet.hasPlaylists && query.maker !== '' && query.text.trim() === '' && (
        <MakerPlaylists key={query.maker} planet={planet} maker={query.maker} />
      )}
      {canFilter && (
        <ExploreFilters key={found.tries} planet={planet} query={query} search={search} />
      )}
      {found.isKeptHere && <p className="planet-note">{planet.api.text.find('find.keptHere')}</p>}
      <FoundProjects
        planet={planet}
        query={query}
        search={search}
        found={found}
        show={show}
        grid={grid}
      />
      {found.hasMore && (
        <button
          type="button"
          className="planet-button planet-more"
          disabled={found.isLoading}
          onClick={() => {
            markShown();
            // A page that did not come is asked for again, not skipped.
            if (found.problem === null) found.showMore();
            else found.tryAgain();
          }}
        >
          {planet.api.text.find('find.more')}
        </button>
      )}
    </div>
  );
}
