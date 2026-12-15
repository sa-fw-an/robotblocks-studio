import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { SharedProject } from '../planet-answers';
import { listShared } from '../planet-calls';
import type { ListQuery } from '../planet-calls';
import { EmptyState, LoadingCards } from './empty-state';
import { ProjectCard } from './project-card';
import { SearchForm } from './search-form';
import type { Planet } from './use-planet';

const FIRST_QUERY: ListQuery = { text: '', tag: '', order: 'newest', page: 1 };

type Found = { query: ListQuery; projects: SharedProject[]; hasMore: boolean; isLoading: boolean };

// Pages count from the newest, so a project published while someone reads moves the rest down one,
// and the next page starts with one already shown. It is shown once.
function addNew(earlier: SharedProject[], page: SharedProject[]): SharedProject[] {
  const shown = new Set(earlier.map((project) => project.id));
  return [...earlier, ...page.filter((project) => !shown.has(project.id))];
}

// A later page adds to the list; a new search starts it again.
function useFound(planet: Planet) {
  const [found, setFound] = useState<Found>({
    query: FIRST_QUERY,
    projects: [],
    hasMore: false,
    isLoading: true,
  });
  const latestAsk = useRef(0);
  async function find(query: ListQuery): Promise<void> {
    latestAsk.current += 1;
    const ask = latestAsk.current;
    if (query.page === 1) setFound({ query, projects: [], hasMore: false, isLoading: true });
    const answer = await listShared(planet.server, query);
    // A newer search or page was asked for while this one loaded: only its answer is shown.
    if (ask !== latestAsk.current) return;
    if (!answer.isOk) {
      setFound((now) => ({ ...now, isLoading: false }));
      planet.say(answer.problem);
      return;
    }
    const earlier = query.page === 1 ? [] : found.projects;
    const projects = addNew(earlier, answer.value.projects);
    setFound({ query, projects, hasMore: answer.value.hasMore, isLoading: false });
    if (query.page === 1) planet.say(projects.length === 0 ? 'done.foundNone' : 'done.found');
  }
  return { found, find };
}

type ExploreProps = { api: PluginApi; planet: Planet; show: (project: SharedProject) => void };

function FoundProjects({
  api,
  found,
  show,
}: {
  api: PluginApi;
  found: Found;
  show: ExploreProps['show'];
}) {
  if (found.isLoading && found.projects.length === 0)
    return <LoadingCards label={api.text.find('find.loading')} />;
  if (found.projects.length === 0) {
    return (
      <EmptyState
        icon="search"
        title={api.text.find('find.emptyTitle')}
        text={api.text.find('find.emptyText')}
      />
    );
  }
  return (
    <ul className="planet-grid">
      {found.projects.map((project) => (
        <ProjectCard
          key={project.id}
          api={api}
          project={project}
          show={() => {
            show(project);
          }}
        />
      ))}
    </ul>
  );
}

/** Explore: search what others share, newest first, and open one to see it, open it, remix it or report it. */
export function Explore({ api, planet, show }: ExploreProps): ReactNode {
  const { found, find } = useFound(planet);
  useEffect(() => {
    void find(FIRST_QUERY);
    // Only when Explore opens: later searches come from the form.
  }, []);
  return (
    <>
      <SearchForm
        api={api}
        query={found.query}
        shownTags={found.projects.flatMap((project) => project.tags)}
        search={(query) => void find(query)}
      />
      <FoundProjects api={api} found={found} show={show} />
      {found.hasMore && (
        <button
          type="button"
          className="planet-button planet-more"
          onClick={() => void find({ ...found.query, page: found.query.page + 1 })}
        >
          {api.text.find('find.more')}
        </button>
      )}
    </>
  );
}
