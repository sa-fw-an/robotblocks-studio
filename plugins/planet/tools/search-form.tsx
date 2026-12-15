import { useState } from 'react';
import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { ListQuery } from '../planet-calls';
import { Segmented } from './segmented';
import { TextBox } from './text-box';

// Long enough for a few words; the server takes up to 100 letters.
const MOST_SEARCH_CHARS = 100;
const MOST_TAG_CHARS = 24;
// Enough tags to choose from at a glance, few enough for one or two rows.
const MOST_CHIPS = 8;

type SearchFormProps = {
  api: PluginApi;
  query: ListQuery;
  // The tags of the projects shown now, so a press finds more like them.
  shownTags: readonly string[];
  search: (query: ListQuery) => void;
};

// The tags shown most often come first.
function popularTags(shownTags: readonly string[], chosen: string): string[] {
  const counts = new Map<string, number>();
  for (const tag of shownTags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  const popular = [...counts.keys()].sort(
    (first, second) => (counts.get(second) ?? 0) - (counts.get(first) ?? 0),
  );
  const chips = popular.slice(0, MOST_CHIPS);
  return chosen === '' || chips.includes(chosen) ? chips : [chosen, ...chips];
}

type ChipsProps = { api: PluginApi; tags: string[]; chosen: string; choose: (tag: string) => void };

// A chosen tag is pressed; pressing it again clears it.
function TagChips({ api, tags, chosen, choose }: ChipsProps): ReactNode {
  if (tags.length === 0) return null;
  return (
    <div className="planet-chips" role="group" aria-label={api.text.find('find.tagsLabel')}>
      {tags.map((tag) => (
        <button
          key={tag}
          type="button"
          aria-pressed={tag === chosen}
          onClick={() => {
            choose(tag === chosen ? '' : tag);
          }}
        >
          {tag}
        </button>
      ))}
    </div>
  );
}

type FieldsProps = {
  find: (key: string) => string;
  typed: ListQuery;
  type: (typed: ListQuery) => void;
  searchNow: (change: Partial<ListQuery>) => void;
};

// Words and a tag search when the form is sent; the order searches at once.
function SearchFields({ find, typed, type, searchNow }: FieldsProps): ReactNode {
  return (
    <>
      <TextBox
        label={find('words')}
        type="search"
        value={typed.text}
        placeholder={find('wordsHint')}
        mostChars={MOST_SEARCH_CHARS}
        change={(text) => {
          type({ ...typed, text });
        }}
      />
      <TextBox
        label={find('tag')}
        value={typed.tag}
        placeholder={find('tagHint')}
        mostChars={MOST_TAG_CHARS}
        change={(tag) => {
          type({ ...typed, tag });
        }}
      />
      <OrderField find={find} typed={typed} type={type} searchNow={searchNow} />
    </>
  );
}

// The order's label sits above it like the others; the switch's group is named by it for a screen reader.
function OrderField({ find, typed, searchNow }: FieldsProps): ReactNode {
  return (
    <div className="planet-field">
      <span className="planet-label" aria-hidden="true">
        {find('order')}
      </span>
      <Segmented
        label={find('order')}
        segments={[
          { value: 'newest', words: find('newest') },
          { value: 'remixed', words: find('remixed') },
        ]}
        chosen={typed.order}
        choose={(order) => {
          searchNow({ order });
        }}
      />
    </div>
  );
}

/** Explore's search: words, a tag and the order, with chips of the tags shown now. The order and a chip search at once. */
export function SearchForm({ api, query, shownTags, search }: SearchFormProps): ReactNode {
  const [typed, setTyped] = useState(query);
  const find = (key: string) => api.text.find(`find.${key}`);
  const searchNow = (change: Partial<ListQuery>) => {
    const next = { ...typed, ...change, page: 1 };
    setTyped(next);
    search(next);
  };
  return (
    <div className="planet-search-area">
      <form
        role="search"
        className="planet-search"
        onSubmit={(event) => {
          event.preventDefault();
          searchNow({});
        }}
      >
        <SearchFields find={find} typed={typed} type={setTyped} searchNow={searchNow} />
        <button type="submit" className="planet-button is-primary">
          <Icon name="search" />
          {find('go')}
        </button>
      </form>
      <TagChips
        api={api}
        tags={popularTags(shownTags, typed.tag)}
        chosen={typed.tag}
        choose={(tag) => {
          searchNow({ tag });
        }}
      />
    </div>
  );
}
