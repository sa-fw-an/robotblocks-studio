import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { SharedProject } from '../planet-answers';
import { listShared } from '../planet-calls';
import type { ListQuery } from '../planet-calls';
import { ProjectCard } from './project-card';
import { TextBox } from './text-box';
import type { Planet } from './use-planet';

const FIRST_QUERY: ListQuery = { text: '', tag: '', order: 'newest', page: 1 };

type ExploreProps = {
  api: PluginApi;
  planet: Planet;
  askToReport: (project: SharedProject) => void;
};

type Found = { query: ListQuery; projects: SharedProject[]; hasMore: boolean };

// Pages count from the newest, so a project published while someone reads moves the rest down one,
// and the next page starts with one already shown. It is shown once.
function addNew(earlier: SharedProject[], page: SharedProject[]): SharedProject[] {
  const shown = new Set(earlier.map((project) => project.id));
  return [...earlier, ...page.filter((project) => !shown.has(project.id))];
}

// A later page adds to the list; a new search starts it again.
function useFound(planet: Planet) {
  const [found, setFound] = useState<Found>({ query: FIRST_QUERY, projects: [], hasMore: false });
  const latestAsk = useRef(0);
  async function find(query: ListQuery): Promise<void> {
    latestAsk.current += 1;
    const ask = latestAsk.current;
    const answer = await listShared(planet.server, query);
    // A newer search or page was asked for while this one loaded: only its answer is shown.
    if (ask !== latestAsk.current) return;
    if (!answer.isOk) {
      planet.say(answer.problem);
      return;
    }
    const earlier = query.page === 1 ? [] : found.projects;
    setFound({
      query,
      projects: addNew(earlier, answer.value.projects),
      hasMore: answer.value.hasMore,
    });
    if (query.page === 1)
      planet.say(answer.value.projects.length === 0 ? 'done.foundNone' : 'done.found');
  }
  return { found, find };
}

// Long enough for a few words; the server takes up to 100 letters.
const MOST_SEARCH_CHARS = 100;
const MOST_TAG_CHARS = 24;

type OrderPickerProps = {
  label: string;
  words: Record<ListQuery['order'], string>;
  order: ListQuery['order'];
  change: (order: ListQuery['order']) => void;
};

function OrderPicker({ label, words, order, change }: OrderPickerProps): ReactNode {
  const id = useId();
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        value={order}
        onChange={(event) => {
          change(event.target.value === 'remixed' ? 'remixed' : 'newest');
        }}
      >
        <option value="newest">{words.newest}</option>
        <option value="remixed">{words.remixed}</option>
      </select>
    </>
  );
}

type FieldsProps = {
  find: (key: string) => string;
  query: ListQuery;
  change: (field: Partial<ListQuery>) => void;
};

function SearchFields({ find, query, change }: FieldsProps): ReactNode {
  return (
    <>
      <TextBox
        label={find('words')}
        type="search"
        value={query.text}
        mostChars={MOST_SEARCH_CHARS}
        change={(text) => {
          change({ text });
        }}
      />
      <TextBox
        label={find('tag')}
        value={query.tag}
        mostChars={MOST_TAG_CHARS}
        change={(tag) => {
          change({ tag });
        }}
      />
      <OrderPicker
        label={find('order')}
        words={{ newest: find('newest'), remixed: find('remixed') }}
        order={query.order}
        change={(order) => {
          change({ order });
        }}
      />
    </>
  );
}

function SearchForm({ api, search }: { api: PluginApi; search: (query: ListQuery) => void }) {
  const [query, setQuery] = useState(FIRST_QUERY);
  const find = (key: string) => api.text.find(`find.${key}`);
  return (
    <form
      role="search"
      className="planet-search"
      onSubmit={(event) => {
        event.preventDefault();
        search({ ...query, page: 1 });
      }}
    >
      <SearchFields
        find={find}
        query={query}
        change={(field) => {
          setQuery({ ...query, ...field });
        }}
      />
      <button type="submit" className="rbs-tool-main">
        {find('go')}
      </button>
    </form>
  );
}

/** Explore: search what others share, and open, remix or report it. The newest show first. */
export function Explore({ api, planet, askToReport }: ExploreProps): ReactNode {
  const { found, find } = useFound(planet);
  useEffect(() => {
    void find(FIRST_QUERY);
    // Only when the window opens: later searches come from the form.
  }, []);
  return (
    <>
      <SearchForm api={api} search={(query) => void find(query)} />
      <ul className="planet-cards">
        {found.projects.map((project) => (
          <ProjectCard
            key={project.id}
            api={api}
            planet={planet}
            project={project}
            askToReport={askToReport}
          />
        ))}
      </ul>
      {found.hasMore && (
        <button
          type="button"
          onClick={() => void find({ ...found.query, page: found.query.page + 1 })}
        >
          {api.text.find('find.more')}
        </button>
      )}
    </>
  );
}
